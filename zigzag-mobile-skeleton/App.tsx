// App.tsx  (project root)
// Loads Syne + DM Sans before rendering anything.
// Run first: expo install @expo-google-fonts/syne @expo-google-fonts/dm-sans expo-font

import { Syne_700Bold, Syne_800ExtraBold, useFonts as useSyne } from '@expo-google-fonts/syne';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  useFonts as useDM,
} from '@expo-google-fonts/dm-sans';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator } from 'react-native';
import { AuthProvider } from './src/auth/AuthContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { colors } from './src/theme/colors';

export default function App() {
  const [syneLoaded]  = useSyne({ Syne_700Bold, Syne_800ExtraBold });
  const [dmLoaded]    = useDM({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold });

  if (!syneLoaded || !dmLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}