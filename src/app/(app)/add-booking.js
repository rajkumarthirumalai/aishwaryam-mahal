import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Image, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { createBooking, fetchBookings } from '../../api/bookings';
import { uploadReceipt } from '../../utils/imageCompressor';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar } from 'react-native-calendars';
import Toast from 'react-native-toast-message';

export default function AddBookingScreen() {
  const { date } = useLocalSearchParams();
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    loadBookings();
  }, []);

  const loadBookings = async () => {
    try {
      const data = await fetchBookings();
      setBookings(data);
    } catch (error) {
      console.error(error);
    }
  };

  const getDailySegments = (booking) => {
    const segments = [];
    let current = new Date(booking.start_time);
    const end = new Date(booking.end_time);
    while (current < end) {
      const tzOffset = current.getTimezoneOffset() * 60000;
      const localDateStr = new Date(current.getTime() - tzOffset).toISOString().split('T')[0];
      let nextMidnight = new Date(current);
      nextMidnight.setHours(24, 0, 0, 0);
      const segmentEnd = nextMidnight < end ? nextMidnight : end;
      segments.push({ dateStr: localDateStr, start: new Date(current), end: new Date(segmentEnd), booking: booking });
      current = nextMidnight;
    }
    return segments;
  };

  const bookingsByDay = React.useMemo(() => {
    const map = {};
    bookings.forEach(b => {
      if (b.status === 'CANCELED') return;
      const segments = getDailySegments(b);
      segments.forEach(seg => {
        if (!map[seg.dateStr]) map[seg.dateStr] = [];
        map[seg.dateStr].push(seg);
      });
    });
    return map;
  }, [bookings]);

  const formatHr = (d) => {
    let h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return d.getMinutes() === 0 ? `${h}${ampm}` : `${h}:${d.getMinutes().toString().padStart(2, '0')}${ampm}`;
  };

  // Initialize with the passed date, or today
  const initStart = date ? new Date(`${date}T09:00:00`) : new Date();
  initStart.setMinutes(0, 0, 0); // Always let 00 minutes be default
  const initEnd = date ? new Date(`${date}T11:00:00`) : new Date(new Date().getTime() + 2 * 60 * 60 * 1000);
  initEnd.setMinutes(0, 0, 0); // Always let 00 minutes be default

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [startTime, setStartTime] = useState(initStart);
  const [endTime, setEndTime] = useState(initEnd);
  const [totalAmount, setTotalAmount] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [receiptUri, setReceiptUri] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // activePicker can be 'startDate', 'startTime', 'endDate', 'endTime', 'startIos', 'endIos', or null
  const [activePicker, setActivePicker] = useState(null);
  
  const router = useRouter();
  const { user } = useAuth();

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      setReceiptUri(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!customerName || !phone || !totalAmount || !advancePaid) {
      Toast.show({ type: 'error', text1: 'Validation Error', text2: 'Please fill all text fields' });
      return;
    }

    setIsSubmitting(true);
    try {
      const tempId = Math.random().toString(36).substring(7);
      let receipt_image_url = null;

      if (receiptUri) {
        receipt_image_url = await uploadReceipt(receiptUri, tempId);
      }

      await createBooking({
        created_by: user.id,
        customer_name: customerName,
        phone_number: phone,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        total_amount: parseFloat(totalAmount),
        advance_paid: parseFloat(advancePaid),
        receipt_image_url
      });

      Toast.show({ type: 'success', text1: 'Success', text2: 'Booking created successfully!' });
      router.back();
    } catch (error) {
      if (error.message.startsWith('OVERLAP:')) {
        Toast.show({ type: 'error', text1: 'Time Slot Unavailable', text2: error.message.replace('OVERLAP: ', '') });
      } else {
        Toast.show({ type: 'error', text1: 'Error', text2: error.message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const [wizardStep, setWizardStep] = useState(null); // 'from-date' | 'from-time' | 'to-date' | 'to-time' | null

  const TIME_SLOTS = [];
  for (let i = 0; i < 24; i++) {
    let h = i % 12 || 12;
    let ampm = i < 12 ? 'AM' : 'PM';
    TIME_SLOTS.push({ label: `${h}:00 ${ampm}`, h: i, m: 0 });
  }

  const renderWizardContent = () => {
    if (wizardStep === 'from-date' || wizardStep === 'to-date') {
      const isStart = wizardStep === 'from-date';
      const d = isStart ? startTime : endTime;
      const tzOffset = d.getTimezoneOffset() * 60000;
      const localDateStr = new Date(d.getTime() - tzOffset).toISOString().split('T')[0];

      return (
        <View>
          <Text style={styles.wizardTitle}>{isStart ? 'Select Start Date' : 'Select End Date'}</Text>
          <Calendar
            current={localDateStr}
            minDate={isStart ? new Date().toISOString().split('T')[0] : new Date(startTime.getTime() - (startTime.getTimezoneOffset() * 60000)).toISOString().split('T')[0]}
            dayComponent={({ date, state }) => {
              const daySegments = bookingsByDay[date.dateString] || [];
              const isSelected = localDateStr === date.dateString;
              let isFull = false;
              let isPartial = false;
              let timeLabel = '';
              
              if (daySegments.length > 0) {
                let minStart = 24;
                let maxEnd = 0;
                daySegments.forEach(seg => {
                  const sHour = seg.start.getHours() + seg.start.getMinutes() / 60;
                  const eHour = (seg.end.getHours() === 0 && seg.end.getMinutes() === 0 && seg.end > seg.start) 
                                  ? 24 : seg.end.getHours() + seg.end.getMinutes() / 60;
                  if (sHour < minStart) minStart = sHour;
                  if (eHour > maxEnd) maxEnd = eHour;
                });
                
                if (minStart <= 10 && maxEnd >= 19) {
                  isFull = true;
                } else {
                  isPartial = true;
                  if (daySegments.length === 1) {
                     const s = daySegments[0].start;
                     const e = daySegments[0].end;
                     timeLabel = `${formatHr(s)}-${e.getHours() === 0 && e.getMinutes() === 0 ? '12AM' : formatHr(e)}`;
                  } else {
                     timeLabel = `${daySegments.length} Bkgs`;
                  }
                }
              }

              // Also block clicking if past date
              const isPast = state === 'disabled';
              const isDisabled = isFull || isPast;

              return (
                <TouchableOpacity 
                  activeOpacity={0.7}
                  disabled={isDisabled}
                  onPress={() => {
                    const [y, m, dayStr] = date.dateString.split('-');
                    if (isStart) {
                      const newStart = new Date(startTime);
                      newStart.setFullYear(parseInt(y), parseInt(m) - 1, parseInt(dayStr));
                      setStartTime(newStart);
                      setWizardStep('from-time');
                    } else {
                      const newEnd = new Date(endTime);
                      newEnd.setFullYear(parseInt(y), parseInt(m) - 1, parseInt(dayStr));
                      setEndTime(newEnd);
                      setWizardStep('to-time');
                    }
                  }}
                  style={[
                    styles.dayCell, 
                    isSelected && styles.selectedDayCell,
                    isFull && styles.fullDayCell,
                    isPast && styles.disabledDayCell
                  ]}
                >
                  <Text style={[
                    styles.dayText, 
                    isFull && styles.fullDayText,
                    isPast && styles.disabledDayText
                  ]}>
                    {date.day}
                  </Text>
                  
                  {isPartial && (
                    <View style={[styles.partialFill, isSelected && styles.selectedPartialFill]}>
                      <Text style={[styles.partialText, isSelected && styles.selectedPartialText]} numberOfLines={1} adjustsFontSizeToFit>
                        {timeLabel}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
            theme={{
              calendarBackground: '#FFFFFF',
              textSectionTitleColor: '#64748B',
              monthTextColor: '#0F172A',
              textMonthFontWeight: '800',
              textDayHeaderFontWeight: '600'
            }}
          />
        </View>
      );
    }

    if (wizardStep === 'from-time' || wizardStep === 'to-time') {
      const isStart = wizardStep === 'from-time';
      const selectedDateObj = isStart ? startTime : endTime;
      const tzOffset = selectedDateObj.getTimezoneOffset() * 60000;
      const selectedDateStr = new Date(selectedDateObj.getTime() - tzOffset).toISOString().split('T')[0];
      const daySegments = bookingsByDay[selectedDateStr] || [];

      return (
        <View>
          <Text style={styles.wizardTitle}>{isStart ? 'Select Start Time' : 'Select End Time'}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {TIME_SLOTS.map((item, index) => {
              const H = item.h + item.m / 60;
              let isBlocked = false;

              // 1. Check past hours for today
              const now = new Date();
              const todayStr = new Date(now.getTime() - tzOffset).toISOString().split('T')[0];
              if (selectedDateStr === todayStr && isStart) {
                const currentH = now.getHours() + now.getMinutes() / 60;
                if (H <= currentH) isBlocked = true;
              }

              // 2. Check existing bookings overlap
              if (!isBlocked && daySegments.length > 0) {
                daySegments.forEach(seg => {
                  const sHour = seg.start.getHours() + seg.start.getMinutes() / 60;
                  const eHour = (seg.end.getHours() === 0 && seg.end.getMinutes() === 0 && seg.end > seg.start) 
                                  ? 24 : seg.end.getHours() + seg.end.getMinutes() / 60;

                  if (isStart) {
                    // Start time cannot fall inside an existing booking
                    if (H >= sHour && H < eHour) {
                      isBlocked = true;
                    }
                  } else {
                    // End time cannot cause the proposed booking range to overlap an existing booking
                    const startTzOffset = startTime.getTimezoneOffset() * 60000;
                    const startStr = new Date(startTime.getTime() - startTzOffset).toISOString().split('T')[0];
                    let S = startTime.getHours() + startTime.getMinutes() / 60;
                    
                    if (startStr < selectedDateStr) {
                       S = 0; // The proposed booking started on a previous day, so it covers from 00:00 today
                    }

                    const maxStart = Math.max(S, sHour);
                    const minEnd = Math.min(H, eHour);
                    if (maxStart < minEnd) {
                      isBlocked = true;
                    }
                  }
                });
              }
              
              // 3. End time must be strictly AFTER start time if they are on the same day
              if (!isBlocked && !isStart) {
                const startTzOffset = startTime.getTimezoneOffset() * 60000;
                const startStr = new Date(startTime.getTime() - startTzOffset).toISOString().split('T')[0];
                if (selectedDateStr === startStr) {
                  const S = startTime.getHours() + startTime.getMinutes() / 60;
                  if (H <= S) isBlocked = true;
                }
              }

              return (
                <TouchableOpacity 
                  key={index}
                  style={[styles.timeSlotBtn, isBlocked && { opacity: 0.4, backgroundColor: '#E2E8F0' }]}
                  disabled={isBlocked}
                  onPress={() => {
                    if (isStart) {
                      const newStart = new Date(startTime);
                      newStart.setHours(item.h, item.m, 0, 0);
                      setStartTime(newStart);
                      setWizardStep('to-date');
                    } else {
                      const newEnd = new Date(endTime);
                      newEnd.setHours(item.h, item.m, 0, 0);
                      setEndTime(newEnd);
                      setWizardStep(null);
                    }
                  }}
                >
                  <Text style={[styles.timeSlotText, isBlocked && { color: '#94A3B8', textDecorationLine: 'line-through' }]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      );
    }
    return null;
  };

  const formatShortDT = (d) => {
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>New Booking</Text>
        <Text style={styles.subtitle}>Enter the hall reservation details below.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Customer Name</Text>
          <TextInput style={styles.input} placeholder="e.g. John Doe" value={customerName} onChangeText={setCustomerName} placeholderTextColor="#94A3B8" />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Phone Number</Text>
          <TextInput style={styles.input} placeholder="e.g. +91 9876543210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholderTextColor="#94A3B8" />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Booking Range</Text>
          <TouchableOpacity style={styles.rangeInput} onPress={() => setWizardStep('from-date')}>
            <View style={styles.rangeValues}>
               <Text style={styles.rangeValueText}>{formatShortDT(startTime)}</Text>
               <Text style={styles.rangeArrow}>→</Text>
               <Text style={styles.rangeValueText}>{formatShortDT(endTime)}</Text>
            </View>
          </TouchableOpacity>
          
          {wizardStep && (
             <View style={styles.wizardInlineCard}>
                <View style={{flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 5}}>
                  <TouchableOpacity onPress={() => setWizardStep(null)}>
                     <Text style={{color: '#EF4444', fontWeight: 'bold'}}>Close</Text>
                  </TouchableOpacity>
                </View>
                {renderWizardContent()}
             </View>
          )}
        </View>

        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: 10 }]}>
            <Text style={styles.label}>Total Amount (₹)</Text>
            <TextInput style={styles.input} placeholder="0.00" value={totalAmount} onChangeText={setTotalAmount} keyboardType="numeric" placeholderTextColor="#94A3B8" />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={styles.label}>Advance Paid (₹)</Text>
            <TextInput style={styles.input} placeholder="0.00" value={advancePaid} onChangeText={setAdvancePaid} keyboardType="numeric" placeholderTextColor="#94A3B8" />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Payment Receipt (Optional)</Text>
          <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImage}>
            <Text style={styles.imagePickerBtnText}>{receiptUri ? 'Change Receipt' : 'Upload Receipt Image'}</Text>
          </TouchableOpacity>
          {receiptUri && (
            <View style={{ marginTop: 15 }}>
              <Image source={{ uri: receiptUri }} style={styles.imagePreview} />
              <TouchableOpacity onPress={() => setReceiptUri(null)} style={{ marginTop: 10, alignSelf: 'center', padding: 8 }}>
                <Text style={{ color: '#EF4444', fontWeight: '600', fontSize: 15 }}>Remove Image</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
      
      <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={isSubmitting}>
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveBtnText}>Confirm Booking</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  content: { padding: 20, paddingBottom: 60 },
  header: { marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A', marginBottom: 5 },
  subtitle: { fontSize: 16, color: '#64748B' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 25,
  },
  inputGroup: { marginBottom: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
  },
  dateSelector: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  dateText: { fontSize: 16, color: '#0F172A' },
  imagePickerBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  imagePickerBtnText: { color: '#475569', fontWeight: '600', fontSize: 15 },
  imagePreview: { width: '100%', height: 200, borderRadius: 8, resizeMode: 'cover' },
  saveBtn: {
    backgroundColor: '#0D9488',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  rangeInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  rangeValues: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  rangeValueText: {
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '700',
    flex: 1,
    textAlign: 'center'
  },
  rangeArrow: {
    fontSize: 18,
    color: '#94A3B8',
    marginHorizontal: 10
  },
  wizardInlineCard: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 15,
  },
  wizardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 15,
    textAlign: 'center'
  },
  timeSlotBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 8,
    width: '31%',
    marginBottom: 10,
    alignItems: 'center'
  },
  timeSlotText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 14
  },
  dayCell: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent'
  },
  dayText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',
    zIndex: 2
  },
  selectedDayCell: {
    borderColor: '#0D9488',
    borderWidth: 2,
  },
  fullDayCell: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  fullDayText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  partialFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: '#E6FFFA',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedPartialFill: {
    backgroundColor: '#0D9488',
  },
  partialText: {
    fontSize: 9,
    color: '#0F766E',
    fontWeight: '700',
    paddingHorizontal: 2,
  },
  selectedPartialText: {
    color: '#FFFFFF',
  },
  disabledDayCell: {
    opacity: 0.4
  },
  disabledDayText: {
    color: '#CBD5E1'
  }
});
