import { supabase } from '../lib/supabase';

export async function checkOverlap(startTime, endTime) {
  // Overlap condition:
  // Existing start time is BEFORE the new end time
  // AND Existing end time is AFTER the new start time
  const { data, error } = await supabase
    .from('bookings')
    .select('id, start_time, end_time, customer_name')
    .eq('status', 'CONFIRMED')
    .lt('start_time', endTime)
    .gt('end_time', startTime)
    .order('end_time', { ascending: false })
    .limit(1);

  if (error) {
    throw new Error('Failed to check for conflicting bookings: ' + error.message);
  }

  if (data && data.length > 0) {
    const overlap = data[0];
    const startStr = new Date(overlap.start_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    const endStr = new Date(overlap.end_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    return { 
      hasOverlap: true, 
      error: `OVERLAP: Already booked from ${startStr} to ${endStr}`
    };
  }

  return { hasOverlap: false, error: null };
}

export async function createBooking(bookingData) {
  const overlap = await checkOverlap(bookingData.start_time, bookingData.end_time);
  
  if (overlap.hasOverlap) {
    throw new Error(overlap.error);
  }

  const { data, error } = await supabase
    .from('bookings')
    .insert([bookingData])
    .select()
    .single();

  if (error) {
    throw new Error('Failed to create booking: ' + error.message);
  }

  return data;
}

export async function fetchBookings() {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, profiles(name, role)')
    .order('start_time', { ascending: true });

  if (error) {
    throw new Error('Failed to fetch bookings: ' + error.message);
  }

  return data;
}

export async function cancelBooking(bookingId) {
  // The cancellation protocol: Never use SQL DELETE. Update status to 'CANCELED'.
  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'CANCELED' })
    .eq('id', bookingId)
    .select()
    .single();

  if (error) {
    throw new Error('Failed to cancel booking: ' + error.message);
  }

  return data;
}
