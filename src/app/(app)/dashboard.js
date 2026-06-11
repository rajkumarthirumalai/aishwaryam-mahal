import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { fetchBookings } from '../../api/bookings';
import { useAuth } from '../../context/AuthContext';
import { useRouter, useFocusEffect } from 'expo-router';
import { logout } from '../../lib/auth';
import { Calendar } from 'react-native-calendars';

export default function DashboardScreen() {
  const [bookings, setBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const { profile } = useAuth();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [])
  );

  const loadBookings = async () => {
    try {
      const data = await fetchBookings();
      setBookings(data);
    } catch (error) {
      console.error(error);
    }
  };

  // Helper to split a booking into daily segments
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
      
      segments.push({
        dateStr: localDateStr,
        start: new Date(current),
        end: new Date(segmentEnd),
        booking: booking
      });

      current = nextMidnight;
    }
    return segments;
  };

  // Group bookings by local date string 'YYYY-MM-DD'
  const bookingsByDay = useMemo(() => {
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

  const filteredBookings = useMemo(() => {
    if (!selectedDate) return bookings;
    const segmentsForDay = bookingsByDay[selectedDate] || [];
    // Extract unique bookings from the segments of this day
    const uniqueBookings = [];
    const seenIds = new Set();
    segmentsForDay.forEach(seg => {
      if (!seenIds.has(seg.booking.id)) {
        seenIds.add(seg.booking.id);
        uniqueBookings.push(seg.booking);
      }
    });
    return uniqueBookings;
  }, [bookings, selectedDate, bookingsByDay]);

  const formatHr = (d) => {
    let h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return d.getMinutes() === 0 ? `${h}${ampm}` : `${h}:${d.getMinutes().toString().padStart(2, '0')}${ampm}`;
  };

  const renderDay = ({ date, state }) => {
    const daySegments = bookingsByDay[date.dateString] || [];
    const isSelected = selectedDate === date.dateString;
    
    let isFull = false;
    let isPartial = false;
    let timeLabel = '';
    
    if (daySegments.length > 0) {
      let minStart = 24;
      let maxEnd = 0;
      
      daySegments.forEach(seg => {
        const sHour = seg.start.getHours() + seg.start.getMinutes() / 60;
        const eHour = (seg.end.getHours() === 0 && seg.end.getMinutes() === 0 && seg.end > seg.start) 
                        ? 24 
                        : seg.end.getHours() + seg.end.getMinutes() / 60;
        
        if (sHour < minStart) minStart = sHour;
        if (eHour > maxEnd) maxEnd = eHour;
      });
      
      // Tamil Nadu hall rule: 
      // If bookings cover the core day (starts before or at 10 AM, and ends at or after 7 PM / 19:00), it's FULL.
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
    
    return (
      <TouchableOpacity 
        activeOpacity={0.7}
        onPress={() => setSelectedDate(date.dateString)}
        style={[
          styles.dayCell, 
          isSelected && styles.selectedDayCell,
          isFull && styles.fullDayCell,
          state === 'disabled' && styles.disabledDayCell
        ]}
      >
        <Text style={[
          styles.dayText, 
          isFull && styles.fullDayText,
          state === 'disabled' && styles.disabledDayText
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
  };

  const renderItem = ({ item }) => {
    const isCanceled = item.status === 'CANCELED';
    const startDate = new Date(item.start_time);
    const endDate = new Date(item.end_time);
    
    const dateOptions = { month: 'short', day: 'numeric', year: 'numeric' };
    const timeOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
    
    return (
      <TouchableOpacity 
        style={[styles.card, isCanceled && styles.canceledCard]}
        onPress={() => router.push(`/(app)/booking/${item.id}`)}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.customerName}>{item.customer_name}</Text>
          <View style={[styles.statusBadge, isCanceled ? styles.statusCanceled : styles.statusActive]}>
            <Text style={[styles.statusText, isCanceled ? styles.statusTextCanceled : styles.statusTextActive]}>
              {item.status}
            </Text>
          </View>
        </View>
        
        <View style={styles.cardBody}>
          <View style={styles.dateTimeContainer}>
            <Text style={styles.dateLabel}>Start</Text>
            <Text style={styles.dateValue}>
              {startDate.toLocaleDateString(undefined, dateOptions)}, {startDate.toLocaleTimeString(undefined, timeOptions)}
            </Text>
            <Text style={[styles.dateLabel, { marginTop: 6 }]}>End</Text>
            <Text style={styles.dateValue}>
              {endDate.toLocaleDateString(undefined, dateOptions)}, {endDate.toLocaleTimeString(undefined, timeOptions)}
            </Text>
          </View>
          
          <View style={styles.amountContainer}>
            <Text style={styles.dateLabel}>Total / Adv</Text>
            <Text style={styles.amountValue}>₹{item.total_amount}</Text>
            <Text style={styles.advanceValue}>₹{item.advance_paid} paid</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      style={styles.container}
      data={filteredBookings}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <>
          <View style={styles.header}>
            <View>
              <Text style={styles.greeting}>Dashboard</Text>
              <Text style={styles.roleBadge}>{profile?.role}</Text>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => { logout(); router.replace('/(auth)/login'); }}>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.calendarContainer}>
            <Calendar
              dayComponent={renderDay}
              theme={{
                calendarBackground: '#FFFFFF',
                textSectionTitleColor: '#64748B',
                monthTextColor: '#0F172A',
                textMonthFontWeight: '800',
                textDayHeaderFontWeight: '600'
              }}
            />
            
            {/* Legend */}
            <View style={styles.legendContainer}>
              <View style={styles.legendItem}>
                <View style={[styles.legendBox, { backgroundColor: '#0D9488' }]} />
                <Text style={styles.legendText}>Full</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={styles.legendPartialBox}>
                  <View style={styles.legendPartialFill} />
                </View>
                <Text style={styles.legendText}>Partial</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendBox, { borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFF' }]} />
                <Text style={styles.legendText}>Free</Text>
              </View>
            </View>
          </View>
          
          <View style={styles.actionHeader}>
            <Text style={styles.sectionTitle}>
              {selectedDate ? `Bookings for ${new Date(selectedDate).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}` : 'All Bookings'}
            </Text>
            <TouchableOpacity 
              style={styles.addBtn} 
              onPress={() => router.push({ pathname: '/(app)/add-booking', params: { date: selectedDate } })}
            >
              <Text style={styles.addBtnText}>+ New Booking</Text>
            </TouchableOpacity>
          </View>
        </>
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No bookings found.</Text>
          {selectedDate && <Text style={styles.emptySubtext}>This day is completely free!</Text>}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  listContent: { padding: 20, paddingBottom: 40 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 15,
    paddingTop: Platform.OS === 'ios' ? 40 : 10,
  },
  greeting: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  roleBadge: { 
    fontSize: 12, 
    fontWeight: '700', 
    color: '#0D9488', 
    backgroundColor: '#CCFBF1', 
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 4,
    overflow: 'hidden'
  },
  logoutBtn: { padding: 10 },
  logoutText: { color: '#64748B', fontWeight: '600' },
  
  calendarContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    paddingBottom: 15
  },

  /* Custom Day Cell Styles */
  legendFull: {
    width: 12,
    height: 12,
    backgroundColor: '#0D9488',
    borderRadius: 2,
    marginRight: 6,
  },
  legendPartial: {
    width: 12,
    height: 12,
    backgroundColor: '#E6FFFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 2,
    marginRight: 6,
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
    backgroundColor: '#E6FFFA', // Light teal
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedPartialFill: {
    backgroundColor: '#0D9488', // Change to solid teal when selected
  },
  partialText: {
    fontSize: 9,
    color: '#0F766E', // Dark teal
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
  },

  /* Legend Styles */
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    gap: 15
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBox: { width: 14, height: 14, borderRadius: 3 },
  legendPartialBox: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden', justifyContent: 'flex-end' },
  legendPartialFill: { height: '50%', width: '100%', backgroundColor: '#CCFBF1' },
  legendText: { fontSize: 12, color: '#64748B', fontWeight: '500' },

  actionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  addBtn: { backgroundColor: '#0D9488', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  addBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  
  card: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 16, 
    padding: 18, 
    marginBottom: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.05, 
    shadowRadius: 10, 
    elevation: 3 
  },
  canceledCard: { backgroundColor: '#FEF2F2', opacity: 0.8 },
  
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  customerName: { fontSize: 18, fontWeight: '700', color: '#0F172A', flex: 1 },
  
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusActive: { backgroundColor: '#DCFCE7' },
  statusCanceled: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 12, fontWeight: '700' },
  statusTextActive: { color: '#15803D' },
  statusTextCanceled: { color: '#B91C1C' },
  
  cardBody: { flexDirection: 'row', justifyContent: 'space-between' },
  dateTimeContainer: { flex: 2 },
  amountContainer: { flex: 1, alignItems: 'flex-end' },
  
  dateLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '600', marginBottom: 4 },
  dateValue: { fontSize: 15, color: '#334155', fontWeight: '600' },
  timeValue: { fontSize: 14, color: '#64748B', marginTop: 2 },
  
  amountValue: { fontSize: 16, color: '#0F172A', fontWeight: '700' },
  advanceValue: { fontSize: 13, color: '#10B981', fontWeight: '600', marginTop: 2 },
  
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: '#475569' },
  emptySubtext: { fontSize: 14, color: '#0D9488', marginTop: 8, fontWeight: '500' }
});
