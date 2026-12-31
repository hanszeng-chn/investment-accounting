import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { maybeSync } from '@/data/holdings-service';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getDb } from '@/data/db';
import { useLedgerStore } from '@/state/use-ledger-store';
import { ThemeProvider, useTheme } from '@/ui/theme-provider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'OPPO-Regular': require('../../assets/fonts/oppo-regular.ttf'),
    'OPPO-Medium': require('../../assets/fonts/oppo-medium.ttf'),
    'OPPO-Bold': require('../../assets/fonts/oppo-bold.ttf'),
    'FustatFinance-Regular': require('../../assets/fonts/fustat_finance_regular.ttf'),
    'FustatFinance-SemiBold': require('../../assets/fonts/fustat_finance_semi_bold.ttf'),
  });
  const [databaseReady] = useState(() => {
    getDb();
    return true;
  });

  useEffect(() => {
    if ((fontsLoaded || fontError) && databaseReady) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, databaseReady]);

  useEffect(() => {
    useLedgerStore.getState().hydrate();
    const update = () => { void maybeSync()?.then(() => useLedgerStore.getState().reloadAfterRestore()).catch(() => undefined); };
    update();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') update(); });
    return () => listener.remove();
  }, []);

  if ((!fontsLoaded && !fontError) || !databaseReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStack />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedStack() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pageBg },
        }}
      >
        <Stack.Screen
          name="asset/new"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="group/new"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="records/[id]"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </Stack>
    </>
  );
}
