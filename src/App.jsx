import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { RequireAuth } from './lib/auth.jsx';
import { Spinner } from './components/ui.jsx';
import AppShell from './components/AppShell.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const SignIn = lazy(() => import('./pages/SignIn.jsx'));
const SignUp = lazy(() => import('./pages/SignUp.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Discover = lazy(() => import('./pages/Discover.jsx'));
const Players = lazy(() => import('./pages/Players.jsx'));
const AuctionEditor = lazy(() => import('./pages/AuctionEditor.jsx'));
const AuctionDetail = lazy(() => import('./pages/AuctionDetail.jsx'));
const JoinByCode = lazy(() => import('./pages/JoinByCode.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Results = lazy(() => import('./pages/Results.jsx'));
const LiveRoom = lazy(() => import('./pages/live/LiveRoom.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const authed = (el) => <RequireAuth>{el}</RequireAuth>;

export default function App() {
  return (
    <Suspense fallback={<div className="page-center"><Spinner /></div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* Full-screen live room (own top bar). Viewers need no account. */}
        <Route path="/live/:id" element={<LiveRoom />} />
        <Route element={<AppShell />}>
          <Route path="/discover" element={<Discover />} />
          <Route path="/a/:code" element={<JoinByCode />} />
          <Route path="/auctions/:id" element={<AuctionDetail />} />
          <Route path="/auctions/:id/results" element={<Results />} />
          <Route path="/dashboard" element={authed(<Dashboard />)} />
          <Route path="/players" element={authed(<Players />)} />
          <Route path="/auctions/new" element={authed(<AuctionEditor />)} />
          <Route path="/auctions/:id/edit" element={authed(<AuctionEditor />)} />
          <Route path="/profile" element={authed(<Profile />)} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
