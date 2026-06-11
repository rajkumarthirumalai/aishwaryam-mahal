import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, Image, TouchableOpacity, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { createBooking } from '../../api/bookings';
import { uploadReceipt } from '../../utils/imageCompressor';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function AddBookingScreen() {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date(new Date().getTime() + 2 * 60 * 60 * 1000)); // Default 2 hours later
  const [totalAmount, setTotalAmount] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [receiptUri, setReceiptUri] = useState(null);
  
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  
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
    try {
      if (!customerName || !phone || !totalAmount || !advancePaid) {
        throw new Error('Please fill all text fields');
      }

      // Generate a temporary UUID for image upload reference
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

      Alert.alert('Success', 'Booking created successfully!');
      router.back();
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  // Helper for rendering date picker appropriately on Web vs Native
  const renderDateTimePicker = (value, onChange, show, setShow) => {
    if (Platform.OS === 'web') {
      // Use native HTML5 datetime-local input for best Web UX
      const toLocalISOString = (date) => {
        const tzOffset = (new Date()).getTimezoneOffset() * 60000; // offset in milliseconds
        const localISOTime = (new Date(date - tzOffset)).toISOString().slice(0, -1);
        return localISOTime.substring(0, 16);
      };
      return (
        <input 
          type="datetime-local"
          value={toLocalISOString(value)}
          onChange={(e) => onChange(new Date(e.target.value))}
          style={{
            width: '100%',
            padding: '12px',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            fontSize: '16px',
            backgroundColor: '#F8FAFC',
            color: '#0F172A',
            outline: 'none',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}
        />
      );
    }

    // React Native Mobile
    return (
      <View>
        <TouchableOpacity style={styles.dateSelector} onPress={() => setShow(true)}>
          <Text style={styles.dateText}>{value.toLocaleString()}</Text>
        </TouchableOpacity>
        {show && (
          <DateTimePicker
            value={value}
            mode="datetime"
            display="default"
            onChange={(event, selectedDate) => {
              setShow(false);
              if (selectedDate) {
                onChange(selectedDate);
              }
            }}
          />
        )}
      </View>
    );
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
          <Text style={styles.label}>Start Time</Text>
          {renderDateTimePicker(startTime, setStartTime, showStartPicker, setShowStartPicker)}
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>End Time</Text>
          {renderDateTimePicker(endTime, setEndTime, showEndPicker, setShowEndPicker)}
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
          {receiptUri && <Image source={{ uri: receiptUri }} style={styles.imagePreview} />}
        </View>
      </View>
      
      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveBtnText}>Confirm Booking</Text>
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
  imagePreview: { width: '100%', height: 200, marginTop: 15, borderRadius: 8, resizeMode: 'cover' },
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
});
