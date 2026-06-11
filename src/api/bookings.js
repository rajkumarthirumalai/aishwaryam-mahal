import { supabase } from '../lib/supabase';

export async function checkOverlap(startTime, endTime) {
  // Overlap condition:
  // Existing start time is BEFORE the new end time
  // AND Existing end time is AFTER the new start time
  // This allows zero buffer (exact boundary match is okay).
  const { data, error } = await supabase
    .from('bookings')
    .select('id')
    .eq('status', 'CONFIRMED')
    .lt('start_time', endTime)
    .gt('end_time', startTime);

  if (error) {
    throw new Error('Failed to check for conflicting bookings: ' + error.message);
  }

  return data && data.length > 0;
}

export async function createBooking(bookingData) {
  const isOverlapping = await checkOverlap(bookingData.start_time, bookingData.end_time);
  
  if (isOverlapping) {
    throw new Error('Time Slot Unavailable');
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
