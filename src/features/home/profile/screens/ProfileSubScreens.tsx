import React from 'react';
import { PlaceholderScreen } from '../../../../components/PlaceholderScreen';
import { useTranslation } from 'react-i18next';
export { default as PersonalInfoScreen } from './PersonalInfoScreen';
export { default as WaterTrackerScreen } from '../../tracker/screens/WaterTrackerScreen';
export { default as WaterHistoryScreen } from '../../tracker/screens/WaterHistoryScreen';
export { default as WaterSettingsScreen } from './WaterSettingsScreen';
export { default as StepCounterScreen } from '../../tracker/screens/StepCounterScreen';
export { default as WeightTrackerScreen } from '../../tracker/screens/WeightTrackerScreen';
export { default as CalorieCounterScreen } from './CalorieCounterScreen';
export const PreferencesScreen = () => { const { t } = useTranslation(); return <PlaceholderScreen title={t('Profile.preferences')} emoji="⚙️" description={t('Profile.preferencesDesc')} />; };
export { default as NotificationsScreen } from './NotificationsScreen';
export { default as BillingSubscriptionsScreen } from './BillingSubscriptionsScreen';
export { default as LinkedAccountsScreen } from './LinkedAccountsScreen';
export { default as DataAnalyticsScreen } from './DataAnalyticsScreen';

