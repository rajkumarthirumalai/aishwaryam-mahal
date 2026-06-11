import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { fetchBookings } from '../../api/bookings';
import { useAuth } from '../../context/AuthContext';
import { useRouter, useFocusEffect } from 'expo-router';
import { logout } from '../../lib/auth';

export default function DashboardScreen() {
  const [bookings, setBookings] = useState([]);
  const { profile } = useAuth();
  const router = useRouter();

  // Reload bookings when screen comes into focus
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

  const renderItem = ({ item }) => {
    const isCanceled = item.status === 'CANCELED';
    const startDate = new Date(item.start_time);
    const endDate = new Date(item.end_time);
    
    // Format dates nicely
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
            <Text style={styles.dateLabel}>Date & Time</Text>
            <Text style={styles.dateValue}>
              {startDate.toLocaleDateString(undefined, dateOptions)}
            </Text>
            <Text style={styles.timeValue}>
              {startDate.toLocaleTimeString(undefined, timeOptions)} - {endDate.toLocaleTimeString(undefined, timeOptions)}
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
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {profile?.name || 'User'}</Text>
          <Text style={styles.roleBadge}>{profile?.role}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => { logout(); router.replace('/(auth)/login'); }}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.actionHeader}>
        <Text style={styles.sectionTitle}>Recent Bookings</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/(app)/add-booking')}>
          <Text style={styles.addBtnText}>+ New Booking</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={bookings}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No bookings found.</Text>
            <Text style={styles.emptySubtext}>Click + New Booking to create one.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', padding: 20 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 25,
    paddingTop: Platform.OS === 'ios' ? 40 : 10,
  },
  greeting: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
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
  
  actionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  addBtn: { backgroundColor: '#0D9488', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  addBtnText: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  
  listContent: { paddingBottom: 40 },
  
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
  
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, fontWeight: '600', color: '#475569' },
  emptySubtext: { fontSize: 14, color: '#94A3B8', marginTop: 8 }
});
