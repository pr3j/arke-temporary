// src/navigation/RootNavigator.tsx
//
// The three real stages (landing → constellation → memory), wired up with
// React Navigation's native-stack — see ARCHITECTURE.md's "Navigation"
// section for why this over a hand-rolled stage enum (native back-button/
// swipe-back handling, mainly). Modals (add-memory, edit-memory, gift,
// menu, about) are deliberately NOT routes here — same as web and Flutter,
// they're local-state overlays rendered by whichever screen needs them,
// since they were never URL-addressable on web either.
//
// Screens themselves are still placeholders (see each file) — this is the
// skeleton next session's screen work hangs off of.

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LandingScreen } from '../screens/LandingScreen';
import { ConstellationScreen } from '../screens/ConstellationScreen';
import { MemoryViewScreen } from '../screens/MemoryViewScreen';

export type RootStackParamList = {
  Landing: undefined;
  Constellation: undefined;
  MemoryView: { memoryId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Landing"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#000000' },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="Landing" component={LandingScreen} />
        <Stack.Screen name="Constellation" component={ConstellationScreen} />
        <Stack.Screen name="MemoryView" component={MemoryViewScreen} options={{ animation: 'slide_from_right' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
