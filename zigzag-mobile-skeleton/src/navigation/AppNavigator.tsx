// src/navigation/AppNavigator.tsx
// Uses custom BottomNav component instead of React Navigation tab bar.
// This gives full control over the elevated Live button design.

import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme/colors';
import { AuthStackParamList, RootStackParamList } from './types';

import { BottomNav, BottomTabKey } from '../components/BottomNav';

// Main tab screens
import { HomeFeedScreen }    from '../screens/HomeFeedScreen';
import { LeaderboardScreen } from '../screens/LeaderboardScreen';
import { LiveRoomScreen }    from '../screens/LiveRoomScreen';
import { ChatListScreen }    from '../screens/ChatListScreen';
import { ProfileScreen }     from '../screens/ProfileScreen';

// Stack screens
import { FollowingScreen }           from '../screens/FollowingScreen';
import { FollowersScreen }           from '../screens/FollowersScreen';
import { NotificationsScreen }       from '../screens/NotificationsScreen';
import { ProfileSettingsScreen }     from '../screens/ProfileSettingsScreen';
import { EditProfileScreen }         from '../screens/EditProfileScreen';
import { ChatThreadScreen }          from '../screens/ChatThreadScreen';
import { SettingsScreen }            from '../screens/SettingsScreen';
import { PrivacySafetyScreen }       from '../screens/PrivacySafetyScreen';
import { HelpCenterScreen }          from '../screens/HelpCenterScreen';
import { ReportScreen }              from '../screens/ReportScreen';
import { ContentPreferencesScreen }  from '../screens/ContentPreferencesScreen';
import { LanguageScreen }            from '../screens/LanguageScreen';
import { DigitalWellbeingScreen }    from '../screens/DigitalWellbeingScreen';
import { WalletScreen }              from '../screens/WalletScreen';
import { ProUpgradeScreen }          from '../screens/ProUpgradeScreen';
import { SearchUsersScreen }         from '../screens/SearchUsersScreen';
import { AdminModerationScreen }     from '../screens/AdminModerationScreen';
import { AuthLoadingScreen }         from '../screens/auth/AuthLoadingScreen';
import { SignInScreen }              from '../screens/auth/SignInScreen';
import { SignUpScreen }              from '../screens/auth/SignUpScreen';
import { isAdminToolsEnabled }       from '../api/config';

const AppStack  = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();

// ── Tab key → screen component map ────────────────────────────────────────────
const TAB_SCREENS: Record<BottomTabKey, React.ComponentType<any>> = {
  Home:  HomeFeedScreen,
  Ranks: LeaderboardScreen,
  Live:  LiveRoomScreen,
  Chat:  ChatListScreen,
  Me:    ProfileScreen,
};

// ── Custom tab layout (replaces React Navigation Tab.Navigator) ───────────────
function MainTabs() {
  const [activeTab, setActiveTab] = useState<BottomTabKey>('Home');
  const insets = useSafeAreaInsets();
  const ActiveScreen = TAB_SCREENS[activeTab];

  return (
    <View style={styles.tabRoot}>
      {/* Active screen fills all space above the nav bar */}
      <View style={styles.screenArea}>
        <ActiveScreen />
      </View>

      {/* Custom bottom nav sits at the very bottom */}
      <View style={[styles.navWrap, { paddingBottom: insets.bottom }]}>
        <BottomNav active={activeTab} onChange={setActiveTab} />
      </View>
    </View>
  );
}

// ── Full app stack (tabs + modals/push screens) ───────────────────────────────
function AppStackNavigator() {
  const adminToolsEnabled = isAdminToolsEnabled();

  return (
    <AppStack.Navigator
      screenOptions={{
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.bg },
        headerStyle:  { backgroundColor: colors.panel },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: 'DMSans_600SemiBold', fontSize: 16 },
      }}
    >
      {/* Main tab shell — no header */}
      <AppStack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{ headerShown: false }}
      />

      {/* Push screens */}
      <AppStack.Screen name="Following"          component={FollowingScreen} />
      <AppStack.Screen name="Followers"          component={FollowersScreen} />
      <AppStack.Screen name="Notifications"      component={NotificationsScreen} />
      <AppStack.Screen name="ProfileSettings"    component={ProfileSettingsScreen}    options={{ title: 'Profile Settings' }} />
      <AppStack.Screen name="EditProfile"        component={EditProfileScreen}        options={{ title: 'Edit Profile' }} />
      <AppStack.Screen name="SearchUsers"        component={SearchUsersScreen}        options={{ title: 'Find Hunters' }} />
      <AppStack.Screen name="LiveRoom"           component={LiveRoomScreen}           options={{ headerShown: false }} />
      <AppStack.Screen name="ChatThread"         component={ChatThreadScreen}         options={{ headerShown: false }} />
      <AppStack.Screen name="Settings"           component={SettingsScreen}           options={{ headerShown: false }} />
      <AppStack.Screen name="PrivacySafety"      component={PrivacySafetyScreen}      options={{ title: 'Privacy & Safety' }} />
      <AppStack.Screen name="HelpCenter"         component={HelpCenterScreen}         options={{ title: 'Help Center' }} />
      <AppStack.Screen name="Report"             component={ReportScreen}             options={{ title: 'Report' }} />
      <AppStack.Screen name="ContentPreferences" component={ContentPreferencesScreen} options={{ title: 'Content Preferences' }} />
      <AppStack.Screen name="Language"           component={LanguageScreen}           options={{ title: 'Language' }} />
      <AppStack.Screen name="DigitalWellbeing"   component={DigitalWellbeingScreen}   options={{ title: 'Digital Wellbeing' }} />
      <AppStack.Screen name="Wallet"             component={WalletScreen}             options={{ title: 'Wallet' }} />
      <AppStack.Screen name="ProUpgrade"         component={ProUpgradeScreen}         options={{ title: 'Get PRO' }} />

      {adminToolsEnabled ? (
        <AppStack.Screen
          name="AdminModeration"
          component={AdminModerationScreen}
          options={{ title: 'Admin Moderation' }}
        />
      ) : null}
    </AppStack.Navigator>
  );
}

// ── Auth stack ────────────────────────────────────────────────────────────────
function AuthStackNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="SignIn" component={SignInScreen} />
      <AuthStack.Screen name="SignUp" component={SignUpScreen} />
    </AuthStack.Navigator>
  );
}

// ── Navigation theme ──────────────────────────────────────────────────────────
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card:       colors.panel,
    border:     colors.border,
    text:       colors.text,
    primary:    colors.accent,
  },
};

// ── Root navigator ────────────────────────────────────────────────────────────
export function AppNavigator() {
  const { isHydrating, session } = useAuth();

  if (isHydrating) return <AuthLoadingScreen />;

  return (
    <NavigationContainer theme={navTheme}>
      {session ? <AppStackNavigator /> : <AuthStackNavigator />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  screenArea: {
    flex: 1,
  },
  navWrap: {
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});