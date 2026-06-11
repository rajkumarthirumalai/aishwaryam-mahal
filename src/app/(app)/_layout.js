import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="dashboard" options={{ title: 'Bookings Dashboard' }} />
      <Stack.Screen name="add-booking" options={{ title: 'New Booking', presentation: 'modal' }} />
      <Stack.Screen name="booking/[id]" options={{ title: 'Booking Details' }} />
    </Stack>
  );
}
