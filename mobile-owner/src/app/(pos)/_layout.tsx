import React from 'react';
import { Stack } from 'expo-router';

export default function PosLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="register-check" />
      <Stack.Screen name="open-register" />
      <Stack.Screen name="cashier" />
      <Stack.Screen name="select-contact" />
    </Stack>
  );
}
