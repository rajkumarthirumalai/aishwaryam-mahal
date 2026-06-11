import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Image, TouchableOpacity, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { cancelBooking } from '../../../api/bookings';
import { useAuth } from '../../../context/AuthContext';
import Toast from 'react-native-toast-message';

export default function BookingDetailsScreen() {
  const { id } = useLocalSearchParams();
  const [booking, setBooking] = useState(null);
  const { profile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const fetchDetails = async () => {
    const { data, error } = await supabase
      .from('bookings')
      .select('*, profiles(name)')
      .eq('id', id)
      .single();

    if (!error && data) {
      setBooking(data);
    }
  };

  const handleCancel = async () => {
    Alert.alert('Cancel Booking', 'Are you sure you want to cancel this booking?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes, Cancel', style: 'destructive', onPress: async () => {
        try {
          await cancelBooking(id);
          Toast.show({ type: 'success', text1: 'Success', text2: 'Booking has been canceled.' });
          router.back();
        } catch (error) {
          Toast.show({ type: 'error', text1: 'Error', text2: error.message });
        }
      }}
    ]);
  };

  if (!booking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  const pendingAmount = booking.total_amount - booking.advance_paid;
  const isCanceled = booking.status === 'CANCELED';
  
  const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const timeOptions = { hour: 'numeric', minute: '2-digit', hour12: true };

  const start = new Date(booking.start_time);
  const end = new Date(booking.end_time);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{booking.customer_name}</Text>
          <View style={[styles.statusBadge, isCanceled ? styles.statusCanceled : styles.statusActive]}>
            <Text style={[styles.statusText, isCanceled ? styles.statusTextCanceled : styles.statusTextActive]}>
              {booking.status}
            </Text>
          </View>
        </View>
        <Text style={styles.phoneText}>📞 {booking.phone_number}</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Reservation Timeline</Text>
        </View>
        
        <View style={styles.timelineRow}>
          <View style={styles.timelinePoint} />
          <View style={styles.timelineContent}>
            <Text style={styles.timelineLabel}>Check-in</Text>
            <Text style={styles.timelineDate}>{start.toLocaleDateString(undefined, dateOptions)}</Text>
            <Text style={styles.timelineTime}>{start.toLocaleTimeString(undefined, timeOptions)}</Text>
          </View>
        </View>

        <View style={styles.timelineConnector} />

        <View style={styles.timelineRow}>
          <View style={[styles.timelinePoint, { backgroundColor: '#F43F5E' }]} />
          <View style={styles.timelineContent}>
            <Text style={styles.timelineLabel}>Check-out</Text>
            <Text style={styles.timelineDate}>{end.toLocaleDateString(undefined, dateOptions)}</Text>
            <Text style={styles.timelineTime}>{end.toLocaleTimeString(undefined, timeOptions)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Financial Summary</Text>
        </View>
        
        <View style={styles.financialRow}>
          <Text style={styles.financialLabel}>Total Amount</Text>
          <Text style={styles.financialValue}>₹{booking.total_amount}</Text>
        </View>
        
        <View style={styles.financialRow}>
          <Text style={styles.financialLabel}>Advance Paid</Text>
          <Text style={styles.financialValue}>- ₹{booking.advance_paid}</Text>
        </View>

        <View style={styles.divider} />
        
        <View style={styles.financialRow}>
          <Text style={styles.pendingLabel}>Pending Balance</Text>
          <Text style={styles.pendingValue}>₹{pendingAmount}</Text>
        </View>
      </View>

      {booking.receipt_image_url && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Payment Receipt</Text>
          </View>
          <Image source={{ uri: booking.receipt_image_url }} style={styles.receipt} />
        </View>
      )}

      {profile?.role === 'ADMIN' && !isCanceled && (
        <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
          <Text style={styles.cancelBtnText}>Cancel Booking</Text>
        </TouchableOpacity>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, paddingBottom: 60 },
  
  header: { marginBottom: 25 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A', flex: 1 },
  phoneText: { fontSize: 16, color: '#64748B', fontWeight: '500' },
  
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusActive: { backgroundColor: '#DCFCE7' },
  statusCanceled: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 14, fontWeight: '700' },
  statusTextActive: { color: '#15803D' },
  statusTextCanceled: { color: '#B91C1C' },
  
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: { marginBottom: 20 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start' },
  timelinePoint: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#0D9488', marginTop: 5, marginRight: 15 },
  timelineConnector: { width: 2, height: 30, backgroundColor: '#E2E8F0', marginLeft: 5, marginVertical: 5 },
  timelineContent: { flex: 1 },
  timelineLabel: { fontSize: 13, color: '#94A3B8', fontWeight: '600', textTransform: 'uppercase', marginBottom: 2 },
  timelineDate: { fontSize: 16, color: '#334155', fontWeight: '600' },
  timelineTime: { fontSize: 14, color: '#64748B', marginTop: 2 },
  
  financialRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  financialLabel: { fontSize: 16, color: '#64748B' },
  financialValue: { fontSize: 16, color: '#0F172A', fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 12 },
  pendingLabel: { fontSize: 18, color: '#0F172A', fontWeight: '700' },
  pendingValue: { fontSize: 20, color: '#F59E0B', fontWeight: '800' },
  
  receipt: { width: '100%', height: 250, borderRadius: 12, resizeMode: 'cover', backgroundColor: '#F8FAFC' },
  
  cancelBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  cancelBtnText: { color: '#DC2626', fontSize: 16, fontWeight: '700' }
});
