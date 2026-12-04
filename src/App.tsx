import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './app-context';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { AccountsPage } from './pages/Accounts';
import { AnalyticsPage } from './pages/Analytics';
import { BillingPage } from './pages/Billing';
import { CalendarPage } from './pages/Calendar';
import { CaptionsPage } from './pages/Captions';
import { LibraryPage } from './pages/Library';
import { LoginPage } from './pages/Login';
import { OnboardingPage } from './pages/Onboarding';
import { PaywallPage } from './pages/Paywall';
import { PostEditorPage } from './pages/PostEditor';
import { PostsPage } from './pages/Posts';
import { ResetPasswordPage } from './pages/ResetPassword';
import { SequenceEditorPage } from './pages/SequenceEditor';
import { SequencesPage } from './pages/Sequences';
import { SettingsPage } from './pages/Settings';
import { TodayPage } from './pages/Today';

export function App() {
  const { ready, user, businesses, business } = useApp();
  const location = useLocation();

  if (!ready) return <Spinner />;
  if (!user) return location.pathname === '/reset-password' ? <ResetPasswordPage /> : <LoginPage />;
  // Paid app: nothing past this point without an active subscription.
  if (!user.pro) return <PaywallPage />;
  // FR-1: first run asks for a business name before anything else.
  if (!businesses.length) return <OnboardingPage />;

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* key remounts pages when the business changes, so nothing leaks between brands */}
        <Route index element={<TodayPage key={business?.id} />} />
        <Route path="calendar" element={<CalendarPage key={business?.id} />} />
        <Route path="library" element={<LibraryPage key={business?.id} />} />
        <Route path="captions" element={<CaptionsPage key={business?.id} />} />
        <Route path="posts" element={<PostsPage key={business?.id} />} />
        <Route path="posts/new" element={<PostEditorPage key={business?.id} />} />
        <Route path="posts/:id" element={<PostEditorPage key={business?.id} />} />
        <Route path="sequences" element={<SequencesPage key={business?.id} />} />
        <Route path="sequences/new" element={<SequenceEditorPage key={business?.id} />} />
        <Route path="sequences/:id" element={<SequenceEditorPage key={business?.id} />} />
        <Route path="accounts" element={<AccountsPage key={business?.id} />} />
        <Route path="analytics" element={<AnalyticsPage key={business?.id} />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
