// App.tsx
//
// Root entry point. Unlike the Flutter port's main.dart, there's no async
// setup to gate a loading screen on — MMKV opens synchronously and
// ArkERepository/MoodRepository are plain function modules (see
// ARCHITECTURE.md's "Local storage" section) — so this can render the
// navigator immediately.

import 'react-native-gesture-handler'; // must be the first import — see react-native-gesture-handler's own docs
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './src/i18n'; // side-effect: initializes i18next before anything renders
import { RootNavigator } from './src/navigation/RootNavigator';
import { ToastOverlay } from './src/components/ToastOverlay';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <RootNavigator />
        <ToastOverlay />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
