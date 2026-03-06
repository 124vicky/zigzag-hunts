export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  Following: undefined;
  Followers: undefined;
  Notifications: undefined;
  ProfileSettings: undefined;
  EditProfile: undefined;
  SearchUsers: undefined;
  LiveRoom: undefined;
  ChatThread: { userId?: string; threadId?: string } | undefined;
  Settings: undefined;
  PrivacySafety: undefined;
  HelpCenter: undefined;
  Report: undefined;
  ContentPreferences: undefined;
  Language: undefined;
  DigitalWellbeing: undefined;
  Wallet: undefined;
  ProUpgrade: undefined;
  AdminModeration: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Leaderboard: undefined;
  Live: undefined;
  Chat: undefined;
  Profile: undefined;
};
