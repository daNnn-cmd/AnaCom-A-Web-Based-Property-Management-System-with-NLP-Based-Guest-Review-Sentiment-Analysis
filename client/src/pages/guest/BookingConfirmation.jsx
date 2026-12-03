import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { CheckCircle, Calendar, MapPin, Users, DollarSign, Mail, Phone, Star, Gift, Eye, X, Building, Receipt, CreditCard, Clock, ShieldCheck, Check } from 'lucide-react';
import { useAuth } from '../../utils/authContext';

export function BookingConfirmation() {
  const location = useLocation();
  const { user } = useAuth();
  const bookingData = location.state || {};
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  useEffect(() => {
    // Scroll to top on page load
    window.scrollTo(0, 0);
  }, []);

  const fallbackBookingId = `BK${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  const displayBookingId = bookingData.bookingId || fallbackBookingId;

  return (
    <div className="min-h-screen bg-[#f7f9fa] pb-16 font-['Inter',sans-serif]">
      {/* ── Top Stepper ── */}
      <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs sticky top-0 z-30 mb-8">
        <div className="max-w-[1140px] mx-auto px-4 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/" className="flex items-center gap-2 group">
              <span className="text-xl font-black tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
                Ana<span className="text-[#2563eb]">Com</span>
              </span>
            </Link>
          </div>

          {/* Stepper Progress Bar: Step 3 Active/Confirmed! */}
          <nav aria-label="Checkout Progress" className="flex items-center gap-2 sm:gap-4 md:gap-6">
            {/* Step 1: Customer Information (Done) */}
            <div className="flex items-center gap-2 text-left opacity-90">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 1</span>
                <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
                  Customer information
                </span>
              </div>
            </div>

            {/* Connecting Bar: 1 -> 2 (Completed) */}
            <div className="w-8 sm:w-14 md:w-20 h-1 rounded-full bg-emerald-500" />

            {/* Step 2: Payment Information (Done) */}
            <div className="flex items-center gap-2 text-left opacity-90">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 2</span>
                <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
                  Payment information
                </span>
              </div>
            </div>

            {/* Connecting Bar: 2 -> 3 (Completed) */}
            <div className="w-8 sm:w-14 md:w-20 h-1 rounded-full bg-emerald-500" />

            {/* Step 3: Booking Confirmed (Active) */}
            <div className="flex items-center gap-2 text-left">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2563eb] text-white flex items-center justify-center text-xs font-black ring-4 ring-blue-100 shadow-xs shrink-0">
                3
              </span>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 3</span>
                <span className="text-xs font-bold text-[#2563eb] whitespace-nowrap">
                  Booking confirmed!
                </span>
              </div>
            </div>
          </nav>

          <div className="shrink-0">
            <Link
              to="/guest/bookings"
              className="text-xs font-extrabold text-blue-600 hover:text-blue-700 border border-blue-200 hover:bg-blue-50/50 px-4 py-1.5 rounded-full transition-all"
            >
              My Bookings
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Success Message */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-6 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
          <p className="text-gray-600 mb-4">
            Thank you for your reservation. A confirmation email has been sent to your email address.
          </p>
          <div className="inline-block bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-semibold">
            Booking ID: {displayBookingId}
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => setShowDetailsModal(true)}
              className="inline-flex items-center gap-2 bg-[#0095ff] hover:bg-blue-600 text-white px-6 py-2.5 rounded-full font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>View Transaction Details</span>
            </button>
          </div>
        </div>

        {/* Loyalty Points Earned */}
        {bookingData.loyaltyPointsEarned && (
          <div className="bg-gradient-to-br from-purple-50 to-blue-50 border-2 border-purple-200 rounded-lg shadow-lg p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-600 to-blue-600 rounded-full flex items-center justify-center">
                  <Star className="w-6 h-6 text-white fill-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Loyalty Points Earned!</h3>
                  <p className="text-sm text-gray-600">Added to your account</p>
                </div>
              </div>
              <Gift className="w-8 h-8 text-purple-600" />
            </div>
            <div className="bg-white rounded-lg p-4">
              <div className="text-center">
                <p className="text-4xl font-bold text-purple-600 mb-2">
                  +{bookingData.loyaltyPointsEarned}
                </p>
                <p className="text-sm text-gray-600">Loyalty Points</p>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200">
                <p className="text-xs text-gray-600 text-center">
                  🎉 Keep earning points with bookings and reviews to unlock higher tiers and better rewards!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Booking Details */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Booking Details</h2>

          <div className="space-y-4">
            <div className="flex items-start gap-3 pb-4 border-b">
              <MapPin className="w-5 h-5 text-blue-600 mt-1" />
              <div className="flex-1">
                <div className="font-semibold text-gray-900">Property</div>
                <div className="text-gray-600">{bookingData.hotelName || 'Grand Luxury Hotel'}</div>
                <div className="text-sm text-gray-500">{bookingData.location || 'Downtown, New York'}</div>
              </div>
            </div>

            <div className="flex items-start gap-3 pb-4 border-b">
              <Calendar className="w-5 h-5 text-blue-600 mt-1" />
              <div className="flex-1">
                <div className="font-semibold text-gray-900">Check-in & Check-out</div>
                <div className="text-gray-600">
                  {bookingData.checkIn || 'March 15, 2026'} - {bookingData.checkOut || 'March 18, 2026'}
                </div>
                <div className="text-sm text-gray-500">
                  {bookingData.nights || 3} night(s)
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 pb-4 border-b">
              <Users className="w-5 h-5 text-blue-600 mt-1" />
              <div className="flex-1">
                <div className="font-semibold text-gray-900">Guests</div>
                <div className="text-gray-600">
                  {bookingData.adults || 2} Adult(s), {bookingData.children || 0} Child(ren)
                </div>
                <div className="text-sm text-gray-500">Room Type: {bookingData.roomType || 'Deluxe Suite'}</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <DollarSign className="w-5 h-5 text-blue-600 mt-1" />
              <div className="flex-1">
                <div className="font-semibold text-gray-900">Total Amount</div>
                <div className="text-2xl font-bold text-gray-900">₱{(bookingData.totalAmount || 599).toLocaleString()}</div>
                <div className="text-sm text-gray-500">Payment confirmed</div>
              </div>
            </div>
          </div>
        </div>

        {/* Guest Information */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Guest Information</h2>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-gray-400" />
              <span className="text-gray-700">{bookingData.guestName || 'Guest User'}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-gray-400" />
              <span className="text-gray-700">{bookingData.email || 'guest@gmail.com'}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-gray-400" />
              <span className="text-gray-700">{bookingData.phone || '+1 (555) 123-4567'}</span>
            </div>
          </div>
        </div>

        {/* Important Information */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
          <h3 className="font-semibold text-blue-900 mb-3">Important Information</h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li>• Check-in time: 3:00 PM</li>
            <li>• Check-out time: 11:00 AM</li>
            <li>• Please bring a valid photo ID and the credit card used for booking</li>
            <li>• Cancellation is free up to 48 hours before check-in</li>
            <li>• Contact the property directly for any special requests</li>
          </ul>
        </div>

        {/* Earn More Points */}
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-300 rounded-lg p-6 mb-6">
          <div className="flex items-start gap-3">
            <Star className="w-6 h-6 text-yellow-600 fill-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Earn More Loyalty Points!</h3>
              <p className="text-sm text-gray-700 mb-3">
                After your stay, write a review to earn up to <span className="font-bold text-yellow-700">100 bonus points</span>!
              </p>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>✓ 50 points for any review</li>
                <li>✓ +25 bonus points for detailed reviews (100+ characters)</li>
                <li>✓ +25 bonus points for reviews with photos</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <Link
            to={user?.role === 'Guest' || user?.role === 'User' ? '/guest/bookings' : '/profile'}
            className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors text-center"
          >
            View My Bookings
          </Link>
          <Link
            to={user?.role === 'Guest' || user?.role === 'User' ? '/guest/hotels' : '/hotels'}
            className="flex-1 bg-white text-blue-600 border-2 border-blue-600 py-3 rounded-lg font-semibold hover:bg-blue-50 transition-colors text-center"
          >
            Book Another Hotel
          </Link>
        </div>
      </div>

      {/* ── Transaction Details Modal ── */}
      {showDetailsModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
          onClick={() => setShowDetailsModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#0095ff] flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                    Transaction & Booking Details
                  </h3>
                  <p className="text-xs text-slate-400">Ref: {displayBookingId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Details */}
            <div className="py-5 space-y-4 text-xs">
              {/* Hotel & Room Info */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-400">Property</span>
                    <h4 className="font-extrabold text-slate-900 text-sm">{bookingData.hotelName || 'Grand Luxury Hotel'}</h4>
                    <p className="text-slate-500 text-[11px] mt-0.5">{bookingData.location || 'Davao City, Philippines'}</p>
                  </div>
                  <span className="bg-emerald-50 text-emerald-600 font-bold px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-100">
                    Confirmed
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200/60 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400">Room Type: </span>
                    <span className="font-bold text-slate-800">{bookingData.roomType || 'Standard Room'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Room No: </span>
                    <span className="font-bold text-slate-800">{bookingData.roomNumber ? `No. ${bookingData.roomNumber}` : 'Assigned on arrival'}</span>
                  </div>
                </div>
              </div>

              {/* Guest & Schedule Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Lead Guest</span>
                  <p className="font-bold text-slate-900">{bookingData.guestName || user?.fullName || 'Guest User'}</p>
                  <p className="text-slate-500 text-[11px]">{bookingData.email || user?.email || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{bookingData.phone || user?.phone || '—'}</p>
                </div>

                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Stay Schedule</span>
                  <p className="font-bold text-slate-900">{bookingData.checkIn || '—'} &rarr; {bookingData.checkOut || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{bookingData.nights || 1} Night(s) &bull; {bookingData.adults || 2} Adults</p>
                  <p className="text-[10px] text-slate-400">Check-in: 2:00 PM &bull; Check-out: 12:00 PM</p>
                </div>
              </div>

              {/* Financial & Payment Breakdown */}
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-2.5">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Payment & Billing Summary</span>
                <div className="flex justify-between text-slate-600">
                  <span>Payment Method</span>
                  <span className="font-bold text-slate-900">{bookingData.paymentMethod || 'Cash upon Arrival'}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Room Stay ({bookingData.nights || 1} night)</span>
                  <span className="font-medium text-slate-800">₱{((bookingData.totalAmount || 2500) * 0.88).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>VAT & Service Taxes (12%)</span>
                  <span className="font-medium text-slate-800">₱{((bookingData.totalAmount || 2500) * 0.12).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900 text-xs">Total Amount</span>
                  <span className="font-black text-[#0095ff] text-base">₱{Number(bookingData.totalAmount || 2500).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <Link
                to={user?.role === 'Guest' || user?.role === 'User' ? '/guest/bookings' : '/profile'}
                className="px-5 py-2.5 bg-[#0095ff] hover:bg-blue-600 text-white rounded-xl font-bold text-xs shadow-md transition-colors cursor-pointer no-underline inline-block"
              >
                View in Itinerary Manager
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
