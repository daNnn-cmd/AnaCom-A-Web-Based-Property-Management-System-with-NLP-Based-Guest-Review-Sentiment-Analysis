import { createBrowserRouter } from 'react-router';
import { Root } from './Root';
import { Home } from './pages/Home';
import { Hotels } from './pages/hotels/Hotels';
import { HotelDetails } from './pages/hotels/HotelDetails';
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { PartnerDashboard } from './pages/partner/PartnerDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { NlpTester } from './pages/NlpTester';
import { ReviewsPage } from './pages/hotels/ReviewsPage';
import { Profile } from './pages/guest/Profile';
import { BookingConfirmation } from './pages/guest/BookingConfirmation';
import { Favorites } from './pages/guest/Favorites';
import { Checkout } from './pages/guest/Checkout';
import { GuestDashboard } from './pages/guest/GuestDashboard';
import { NotFound } from './pages/NotFound';
import { GuestComplaintAccess } from './pages/complaints/GuestComplaintAccess';
import { GuestComplaintSubmit } from './pages/complaints/GuestComplaintSubmit';
import { GuestComplaintStatus } from './pages/complaints/GuestComplaintStatus';
import { HotelComplaintManagement } from './pages/complaints/HotelComplaintManagement';
import { HotelComplaintNotifications } from './pages/complaints/HotelComplaintNotifications';

import { ProtectedRoute } from './components/ProtectedRoute';

function ProtectedNlpTester() {
  return (
    <ProtectedRoute allowedRoles={['Admin']}>
      <NlpTester />
    </ProtectedRoute>
  );
}

function ProtectedGuestDashboard() {
  return (
    <ProtectedRoute allowedRoles={['Guest', 'User', 'Admin']}>
      <GuestDashboard />
    </ProtectedRoute>
  );
}

function ProtectedAdminDashboard() {
  return (
    <ProtectedRoute allowedRoles={['Admin']}>
      <AdminDashboard />
    </ProtectedRoute>
  );
}

function ProtectedPartnerDashboard() {
  return (
    <ProtectedRoute allowedRoles={['Partner', 'Manager', 'Staff', 'Admin']}>
      <PartnerDashboard />
    </ProtectedRoute>
  );
}

function ProtectedHotelComplaints() {
  return (
    <ProtectedRoute allowedRoles={['Partner', 'Manager', 'Staff', 'Admin']}>
      <HotelComplaintManagement />
    </ProtectedRoute>
  );
}

function ProtectedHotelNotifications() {
  return (
    <ProtectedRoute allowedRoles={['Partner', 'Manager', 'Staff', 'Admin']}>
      <HotelComplaintNotifications />
    </ProtectedRoute>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      { index: true, Component: Home },
      { path: 'hotels', Component: Hotels },
      { path: 'hotels/:id', Component: HotelDetails },
      { path: 'login', Component: Login },
      { path: 'register', Component: Register },
      { path: 'profile', Component: Profile },
      { path: 'favorites', Component: Favorites },
      { path: 'booking-confirmation', Component: BookingConfirmation },
      { path: 'checkout', Component: Checkout },
      { path: 'complaint/access', Component: GuestComplaintAccess },
      { path: 'complaint/submit', Component: GuestComplaintSubmit },
      { path: 'complaint/status', Component: GuestComplaintStatus },
      { path: 'feedback/access', Component: GuestComplaintAccess },
      { path: 'feedback/submit', Component: GuestComplaintSubmit },
      { path: 'feedback/status', Component: GuestComplaintStatus },
      { path: 'reviews', Component: ReviewsPage },
      { path: 'nlp-tester', Component: ProtectedNlpTester },
      { path: '*', Component: NotFound },
    ],
  },
  {
    path: '/partner/dashboard',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/properties',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/rooms',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/bookings',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/reviews',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/sentiment',
    Component: ProtectedPartnerDashboard,
  },
  {
    path: '/partner/complaints',
    Component: ProtectedHotelComplaints,
  },
  {
    path: '/partner/feedback',
    Component: ProtectedHotelComplaints,
  },
  {
    path: '/partner/notifications',
    Component: ProtectedHotelNotifications,
  },
  {
    path: '/admin/dashboard',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/properties',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/hotels',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/sentiment',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/analytics',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/complaints',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/feedback',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/users',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/bookings',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/loyalty',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/security',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/settings',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/payments',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/admin/nlp-tester',
    Component: ProtectedAdminDashboard,
  },
  {
    path: '/guest/dashboard',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/bookings',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/hotels',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/complaints',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/feedback',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/profile',
    Component: ProtectedGuestDashboard,
  },
  {
    path: '/guest/loyalty',
    Component: ProtectedGuestDashboard,
  },
]);
