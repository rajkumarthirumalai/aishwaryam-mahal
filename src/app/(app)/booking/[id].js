import React, { useEffect, useState } from 'react';
import { View, Text, Button, StyleSheet, ActivityIndicator, Alert, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { cancelBooking } from '../../../api/bookings';
import { useAuth } from '../../../context/AuthContext';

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
      { text: 'No' },
      { text: 'Yes', style: 'destructive', onPress: async () => {
        try {
          await cancelBooking(id);
          Alert.alert('Success', 'Booking has been canceled.');
          router.back();
        } catch (error) {
          Alert.alert('Error', error.message);
        }
      }}
    ]);
  };

  if (!booking) return <ActivityIndicator style={{ flex: 1 }} size="large" />;

  const pendingAmount = booking.total_amount - booking.advance_paid;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{booking.customer_name}</Text>
      <Text>Phone: {booking.phone_number}</Text>
      <Text>Status: <Text style={{ color: booking.status === 'CANCELED' ? 'red' : 'green'}}>{booking.status}</Text></Text>
      <View style={styles.divider} />
      
      <Text style={styles.subtitle}>Timeline</Text>
      <Text>Start: {new Date(booking.start_time).toLocaleString()}</Text>
      <Text>End: {new Date(booking.end_time).toLocaleString()}</Text>
      <View style={styles.divider} />
      
      <Text style={styles.subtitle}>Financial Details</Text>
      <Text>Total: ₹{booking.total_amount}</Text>
      <Text>Advance Paid: ₹{booking.advance_paid}</Text>
      <Text style={styles.pending}>Pending: ₹{pendingAmount}</Text>
      
      {booking.receipt_image_url && (
        <View style={styles.receiptContainer}>
          <Text style={styles.subtitle}>Receipt</Text>
          <Image source={{ uri: booking.receipt_image_url }} style={styles.receipt} resizeMode="contain" />
        </View>
      )}

      {/* Cancellation Protocol: Only Admins can trigger this */}
      {profile?.role === 'ADMIN' && booking.status !== 'CANCELED' && (
        <View style={styles.cancelButton}>
          <Button title="Cancel Booking" color="red" onPress={handleCancel} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
  subtitle: { fontSize: 18, fontWeight: 'bold', marginTop: 10, marginBottom: 5 },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 15 },
  pending: { fontSize: 16, fontWeight: 'bold', color: 'orange', marginTop: 5 },
  receiptContainer: { marginTop: 20 },
  receipt: { width: '100%', height: 200, backgroundColor: '#f9f9f9' },
  cancelButton: { marginTop: 30 }
});
