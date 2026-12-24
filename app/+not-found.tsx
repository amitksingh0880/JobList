import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { EmptyState } from '../components/EmptyState';
import { ThemeColors, ThemeSpacing } from '../constants/theme';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <EmptyState
          variant="search"
          title="Page Not Found"
          subtitle="That recruitment link does not exist or may have moved. Head back to the job feed to keep browsing."
          actionLabel="Back to Home"
          onAction={() => router.replace('/')}
          secondaryLabel="Search Jobs"
          onSecondaryAction={() => router.replace('/search')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: ThemeSpacing.lg,
  },
});
