import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { AppStateProvider } from '../context/AppStateContext';
import { BrandSplashScreen } from '../components/BrandSplashScreen';
import { ThemeColors } from '../constants/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (fontError) {
      console.warn('Custom font loading fell back to system fonts:', fontError);
    }
  }, [fontError]);

  const appReady = fontsLoaded || Boolean(fontError);

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <View style={styles.root}>
          <StatusBar barStyle="dark-content" backgroundColor={ThemeColors.background} />
          {appReady ? (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: ThemeColors.background },
                animation: 'slide_from_right',
              }}
            />
          ) : null}

          {showSplash ? (
            <BrandSplashScreen ready={appReady} onFinish={() => setShowSplash(false)} />
          ) : null}
        </View>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
});
