import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ScreenNames } from './ScreenNames/ScreenNames';
import SplashScreen from '../features/auth/screens/SplashScreen';
import WelcomeScreen from '../features/auth/screens/WelcomeScreen';
import { navigationRef } from './NavUtils/NavigationUtils';
import WelcomeLogin from '../features/auth/screens/WelcomeLogin';
import RegisterScreen from '../features/auth/screens/RegisterScreen';
import LoginScreen from '../features/auth/screens/LoginScreen';
import ForgotPasswordScreen from '../features/auth/screens/ForgotPasswordScreen';
import OnboardingMaster from '../features/onboarding/OnboardingMaster';
import ProcessingScreen from '../features/onboarding/ProcessingScreen';
import PlanResultScreen from '../features/onboarding/PlanResultScreen';
import MainTabNavigator from './BottamTab/MainTabNavigator';
import AddFoodScreen from '../features/food/screens/AddFoodScreen/AddFoodScreen';
import FoodDetailScreen from '../features/food/screens/FoodDetailScreen/FoodDetailScreen';
import AddFoodReviewScreen from '../features/food/screens/AddFoodReviewScreen/AddFoodReviewScreen';
import QuickLogScreen from '../features/food/screens/QuickLogScreen/QuickLogScreen';
import CreateFoodScreen from '../features/food/screens/CreateFoodScreen/CreateFoodScreen';
import AiScannerScreen from '../features/food/screens/AiScannerScreen/AiScannerScreen';
import FoodCameraScreen from '../features/food/screens/FoodCameraScreen/FoodCameraScreen';
import PersonalFoodDetailScreen from '../features/food/screens/PersonalFoodDetailScreen/PersonalFoodDetailScreen';
import MealLogDetailScreen from '../features/home/dashboard/screens/MealLogDetailScreen';
import DailyMacrosDetailScreen from '../features/home/dashboard/screens/DailyMacrosDetailScreen';
import NotificationInboxScreen from '../features/home/dashboard/screens/NotificationInboxScreen';
import AddActivityScreen from '../features/activity/screens/AddActivityScreen';
import ActivityHistoryScreen from '../features/activity/screens/ActivityHistoryScreen';
import ActivityDetailScreen from '../features/activity/screens/ActivityDetailScreen';
import CreateActivityScreen from '../features/activity/screens/CreateActivityScreen';
import QuickLogActivityScreen from '../features/activity/screens/QuickLogActivityScreen';
import CoachHomeScreen from '../features/coach/screens/CoachHomeScreen';
import ProgressGalleryScreen from '../features/coach/screens/ProgressGalleryScreen';
import ProgressCompareScreen from '../features/coach/screens/ProgressCompareScreen';
import WorkoutDashboardScreen from '../features/workout/screens/WorkoutDashboardScreen';
import {
  PersonalInfoScreen,   WaterTrackerScreen, WaterSettingsScreen, WaterHistoryScreen,
  StepCounterScreen, WeightTrackerScreen, PreferencesScreen,
  NotificationsScreen, BillingSubscriptionsScreen,
  LinkedAccountsScreen,
  DataAnalyticsScreen,
  CalorieCounterScreen,
} from '../features/home/profile/screens/ProfileSubScreens';
import AccountSecurityScreen from '../features/home/profile/screens/AccountSecurityScreen';
import HelpSupportScreen from '../features/home/profile/screens/HelpSupportScreen';
import ContributorHubScreen from '../features/home/profile/screens/ContributorHubScreen';
import TopContributorsScreen from '../features/home/profile/screens/TopContributorsScreen';
import MyReportsScreen from '../features/home/profile/screens/MyReportsScreen';
import AppAppearanceScreen from '../features/home/profile/screens/AppAppearanceScreen';
import LanguageSelectionScreen from '../features/home/profile/screens/LanguageSelectionScreen';
import StepHistoryScreen from '../features/home/tracker/screens/StepHistoryScreen';
import WeightHistoryScreen from '../features/home/tracker/screens/WeightHistoryScreen';
import WeightSettingsScreen from '../features/home/profile/screens/WeightSettingsScreen';
import BMICalculatorScreen from '../features/home/tracker/screens/BMICalculatorScreen';
import { ReviewModal } from '../components/ReviewModal';

// 🚨 FIX 1: Added the () to execute the function
const Stack = createNativeStackNavigator();

const RootNav = () => {
  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator
        initialRouteName={ScreenNames.SplashScreen}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen
          name={ScreenNames.SplashScreen}
          component={SplashScreen}
        />
        <Stack.Screen
          name={ScreenNames.WelcomeScreen}
          component={WelcomeScreen}
        />
        <Stack.Screen
          name={ScreenNames.WelcomeScreenLogin}
          component={WelcomeLogin}
        />
        <Stack.Screen
          name={ScreenNames.RegisterScreen}
          component={RegisterScreen}
        />
        <Stack.Screen name={ScreenNames.LoginScreen} component={LoginScreen} />
        <Stack.Screen name={ScreenNames.ForgotPasswordScreen} component={ForgotPasswordScreen} />
        <Stack.Screen
          name={ScreenNames.OnboardingMaster}
          component={OnboardingMaster}
        />
        <Stack.Screen
          name={ScreenNames.ProcessingScreen}
          component={ProcessingScreen}
        />
        <Stack.Screen
          name={ScreenNames.PlanResultScreen}
          component={PlanResultScreen}
        />
        <Stack.Screen
          name={ScreenNames.MainTabNavigator}
          component={MainTabNavigator}
        />
        <Stack.Screen
          name={ScreenNames.AddFoodScreen}
          component={AddFoodScreen}
        />
           <Stack.Screen
          name={ScreenNames.FoodDetailScreen}
          component={FoodDetailScreen}
        />
        <Stack.Screen
          name={ScreenNames.AddFoodReviewScreen}
          component={AddFoodReviewScreen}
        />
        <Stack.Screen
          name={ScreenNames.QuickLogScreen}
          component={QuickLogScreen}
        />
        <Stack.Screen
          name={ScreenNames.CreateFoodScreen}
          component={CreateFoodScreen}
        />
        <Stack.Screen
          name={ScreenNames.AiScannerScreen}
          component={AiScannerScreen}
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
        <Stack.Screen
          name={ScreenNames.FoodCameraScreen}
          component={FoodCameraScreen}
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name={ScreenNames.PersonalFoodDetailScreen}
          component={PersonalFoodDetailScreen}
        />
        <Stack.Screen
          name={ScreenNames.MealLogDetailScreen}
          component={MealLogDetailScreen}
        />
        <Stack.Screen
          name={ScreenNames.DailyMacrosDetailScreen}
          component={DailyMacrosDetailScreen}
        />
        <Stack.Screen
          name={ScreenNames.AddActivityScreen}
          component={AddActivityScreen}
        />
        <Stack.Screen
          name={ScreenNames.ActivityHistoryScreen}
          component={ActivityHistoryScreen}
        />
        <Stack.Screen
          name={ScreenNames.ActivityDetailScreen}
          component={ActivityDetailScreen}
        />
        <Stack.Screen
          name={ScreenNames.CreateActivityScreen}
          component={CreateActivityScreen}
        />
        <Stack.Screen name={ScreenNames.QuickLogActivityScreen} component={QuickLogActivityScreen} />
        {/* Coach / Workout Plan */}
        <Stack.Screen name={ScreenNames.CoachHomeScreen} component={CoachHomeScreen} />
        <Stack.Screen name={ScreenNames.ProgressGalleryScreen} component={ProgressGalleryScreen} />
        <Stack.Screen name={ScreenNames.ProgressCompareScreen} component={ProgressCompareScreen} />
        <Stack.Screen name={ScreenNames.WorkoutDashboardScreen} component={WorkoutDashboardScreen} />

        {/* Profile specific tracker screens */}
        <Stack.Screen name={ScreenNames.PersonalInfoScreen} component={PersonalInfoScreen} />
        <Stack.Screen name={ScreenNames.CalorieCounterScreen} component={CalorieCounterScreen} />
        <Stack.Screen name={ScreenNames.WaterTrackerScreen} component={WaterTrackerScreen} />
        <Stack.Screen name={ScreenNames.WaterSettingsScreen} component={WaterSettingsScreen} />
        <Stack.Screen name={ScreenNames.WaterHistoryScreen} component={WaterHistoryScreen} />
        <Stack.Screen name={ScreenNames.StepCounterScreen} component={StepCounterScreen} />
        <Stack.Screen name={ScreenNames.StepHistoryScreen} component={StepHistoryScreen} />
        <Stack.Screen name={ScreenNames.WeightTrackerScreen} component={WeightTrackerScreen} />
        <Stack.Screen name={ScreenNames.WeightHistoryScreen} component={WeightHistoryScreen} />
        <Stack.Screen name={ScreenNames.WeightSettingsScreen} component={WeightSettingsScreen} />
        <Stack.Screen name={ScreenNames.BMICalculatorScreen} component={BMICalculatorScreen} />
        <Stack.Screen name={ScreenNames.PreferencesScreen} component={PreferencesScreen} />
        <Stack.Screen name={ScreenNames.LanguageSelectionScreen} component={LanguageSelectionScreen} />
        <Stack.Screen name={ScreenNames.NotificationsScreen} component={NotificationsScreen} />
        <Stack.Screen name={ScreenNames.AppAppearanceScreen} component={AppAppearanceScreen} />
        <Stack.Screen name={ScreenNames.BillingSubscriptionsScreen} component={BillingSubscriptionsScreen} />
        <Stack.Screen name={ScreenNames.AccountSecurityScreen} component={AccountSecurityScreen} />
        <Stack.Screen name={ScreenNames.LinkedAccountsScreen} component={LinkedAccountsScreen} />
        <Stack.Screen name={ScreenNames.DataAnalyticsScreen} component={DataAnalyticsScreen} />
        <Stack.Screen name={ScreenNames.HelpSupportScreen} component={HelpSupportScreen} />
        <Stack.Screen name={ScreenNames.ContributorHubScreen} component={ContributorHubScreen} />
        <Stack.Screen name={ScreenNames.TopContributorsScreen} component={TopContributorsScreen} />
        <Stack.Screen name={ScreenNames.MyReportsScreen} component={MyReportsScreen} />
        <Stack.Screen name={ScreenNames.NotificationInboxScreen} component={NotificationInboxScreen} />
        {/* 🚨 FIX 2: Added the missing closing tag here */}
      </Stack.Navigator>
    </NavigationContainer>
    <ReviewModal />
    </>
  );
};

export default RootNav;
