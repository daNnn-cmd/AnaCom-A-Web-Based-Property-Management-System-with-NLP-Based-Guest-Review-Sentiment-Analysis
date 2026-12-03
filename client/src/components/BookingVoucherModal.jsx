import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Printer, 
  X, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  FileText, 
  CreditCard, 
  MapPin, 
  Phone, 
  Mail,
  Sparkles,
  BedDouble
} from 'lucide-react';

export default function BookingVoucherModal({ booking, hotel, user, loyaltyData, onClose, showPrint = true }) {
  const printRef = useRef(null);

  if (!booking) return null;

  const bookingId = booking.bookingId || booking.id || 0;
  const voucherCode = `ANA-RES-${String(bookingId).padStart(4, '0')}`;
  const memberId = `ANA-MBR-${String(user?.userId || booking.userId || 6).padStart(4, '0')}`;
  
  const hotelName = booking.hotelName || hotel?.hotelName || 'Hotel Uno';
  const hotelAddress = hotel?.address || 'C.M. Recto Ave, Poblacion District';
  const hotelCity = hotel?.city || 'Davao City, Philippines';
  const hotelPhone = hotel?.phone || '+63 (082) 221-1234';
  const hotelEmail = hotel?.email || 'frontdesk@hoteluno.com';

  const guestName = booking.guestName || user?.fullName || 'Dexter Morgan';
  const guestEmail = booking.guestEmail || user?.email || 'dexter@gmail.com';
  const guestPhone = booking.guestPhone || user?.phone || '+63 917 000 0000';

  const roomTypeName = booking.roomTypeName || 'Standard Queen Room';
  const roomNumber = booking.roomNumber ? `Room ${booking.roomNumber}` : 'Room 507';
  const floorNumber = booking.floorNumber ? `Floor ${booking.floorNumber}` : 'Floor 5';

  const checkInDate = booking.checkInDate || '2026-10-29';
  const checkOutDate = booking.checkOutDate || '2026-10-31';
  
  const nights = booking.nights || Math.max(
    1,
    booking.checkOutDate && booking.checkInDate
      ? Math.round((new Date(booking.checkOutDate) - new Date(booking.checkInDate)) / (1000 * 60 * 60 * 24))
      : 2
  );

  const pricePerNight = Number(booking.pricePerNight || (booking.totalAmount ? booking.totalAmount / nights : 1950));
  const rawTotal = Number(booking.totalAmount || (pricePerNight * nights));
  const vatAmount = rawTotal * 0.12;
  const grandTotal = rawTotal;

  const paymentMethod = booking.paymentMethod || 'Cash (Pay at Hotel)';
  const paymentStatus = booking.paymentStatus || (paymentMethod.toLowerCase().includes('cash') ? 'Pending' : 'Completed');

  const now = new Date();
  const currentTimestamp = now.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  // Payload encoded in the QR code for hotel front desk scanners
  const qrPayload = JSON.stringify({
    system: 'AnaCom Hospitality PMS',
    voucherCode,
    bookingId,
    guest: guestName,
    hotel: hotelName,
    room: `${roomNumber} (${floorNumber})`,
    checkIn: checkInDate,
    checkOut: checkOutDate,
    issuedAt: currentTimestamp,
    status: booking.status || 'Confirmed'
  });

  const handlePrint = () => {
    const prevTitle = document.title;
    document.title = `AnaCom-Voucher-${voucherCode}-${checkInDate}`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1000);
  };

  return createPortal(
    <div id="anacom-voucher-print-root">
      {/* Print Stylesheet */}
      <style>{`
        @media print {
          @page {
            margin: 6mm 10mm;
            size: portrait;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          /* Completely hide app root during print */
          #root, .no-print {
            display: none !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            height: auto !important;
            min-height: auto !important;
            overflow: visible !important;
          }
          #anacom-voucher-print-root {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          /* Reset modal overlays to normal flow so voucher starts at 0,0 */
          .voucher-modal-backdrop {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            backdrop-filter: none !important;
            overflow: visible !important;
            width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            inset: auto !important;
            z-index: auto !important;
          }
          .voucher-modal-card {
            position: static !important;
            display: block !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            width: 100% !important;
            height: auto !important;
          }
          #anacom-printable-voucher {
            display: block !important;
            position: static !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      {/* Modal Backdrop */}
      <div 
        className="voucher-modal-backdrop fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fade-in"
        onClick={onClose}
      >
        <div 
          className="voucher-modal-card bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 relative my-auto max-h-[94vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header & Actions Bar (Hidden in Print) */}
          <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between no-print rounded-t-3xl">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl overflow-hidden border border-slate-100 bg-[#1a2332] flex items-center justify-center shrink-0">
                <img src="/logo.png" alt="AnaCom Logo" className="w-[125%] h-[125%] max-w-none object-cover" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900">
                  Official Hotel Check-In Voucher
                </h3>
                <p className="text-[11px] text-slate-400">Confirmation Ref: {voucherCode}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Voucher Slip Container */}
          <div id="anacom-printable-voucher" ref={printRef} className="p-6 sm:p-8 space-y-4 font-['Inter',sans-serif] text-slate-800">
            
            {/* 1. Header Banner */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 bg-[#1a2332] flex items-center justify-center shrink-0 shadow-xs">
                  <img 
                    src="/logo.png" 
                    alt="AnaCom Logo" 
                    className="w-[125%] h-[125%] max-w-none object-cover" 
                    loading="eager"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#2563eb] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                      AnaCom PMS Verified
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">Electronic Check-In Slip</span>
                    <span className="text-slate-300 text-[10px]">&bull;</span>
                    <span className="text-[10px] font-semibold text-slate-500">Issued: {currentTimestamp}</span>
                  </div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                    {hotelName}
                  </h2>
                </div>
              </div>

              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-white text-emerald-700 border border-emerald-300 shadow-2xs">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {booking.status || 'CONFIRMED'}
                </span>
                <p className="text-[11px] font-mono text-slate-600 font-bold mt-1.5 tracking-wider">
                  {voucherCode}
                </p>
              </div>
            </div>

            {/* 2. Hotel Property Contact & Verification Box */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Property Location</span>
                <div className="flex items-start gap-1.5 text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="font-semibold text-slate-800">{hotelAddress}, {hotelCity}</span>
                </div>
              </div>
              <div className="space-y-1 text-right">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Concierge & Front Desk</span>
                <div className="flex items-center justify-end gap-1.5 text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold">{hotelPhone}</span>
                </div>
                <div className="flex items-center justify-end gap-1.5 text-slate-500 text-[11px]">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{hotelEmail}</span>
                </div>
              </div>
            </div>

            {/* 3. Primary Booking Details & Centered QR Code Section */}
            <div className="border border-slate-200 rounded-2xl p-5 bg-white space-y-4 shadow-xs">
              
              {/* Top Row: Primary Guest & Loyalty Member */}
              <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Primary Guest</span>
                  <p className="text-base font-black text-slate-900 mt-0.5">{guestName}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{guestEmail}</p>
                  <p className="text-xs text-slate-600">{guestPhone}</p>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Loyalty Member</span>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-md text-xs font-bold shadow-2xs">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>{loyaltyData?.tierName || 'Bronze'} Member</span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">{memberId}</p>
                </div>
              </div>

              {/* Middle Row: Room Category, Assigned Unit, Guests */}
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Room Category</span>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-[#2563eb]" /> {roomTypeName}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Assigned Unit</span>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm mt-1">
                    {roomNumber} {floorNumber && <span className="text-slate-500 font-normal">({floorNumber})</span>}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Guests</span>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm mt-1">
                    {booking.adults || 2} Adults {booking.children > 0 ? `, ${booking.children} Child` : ''}
                  </p>
                </div>
              </div>

              {/* Bottom Centered QR Code Box */}
              <div className="border border-slate-200/90 rounded-2xl p-4 bg-slate-50/60 flex flex-col items-center justify-center text-center">
                <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                  <QRCodeSVG 
                    value={qrPayload}
                    size={110}
                    level="H"
                    fgColor="#0f172a"
                  />
                </div>
                <span className="text-[10px] font-black uppercase text-slate-800 tracking-wider mt-2">
                  SCAN TO VERIFY
                </span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                  Express Check-In Kiosk
                </span>
              </div>
            </div>

            {/* 4. Timetable: Check-In & Check-Out Times (Side-by-side) */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-white border border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#2563eb] block">Check-In Date & Time</span>
                <p className="font-black text-slate-900 text-base sm:text-lg mt-0.5">{checkInDate}</p>
                <p className="text-xs text-[#2563eb] font-semibold flex items-center gap-1.5 mt-1">
                  <Clock className="w-3.5 h-3.5" /> Standard check-in from 2:00 PM
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">Check-Out Date & Time</span>
                <p className="font-black text-slate-900 text-base sm:text-lg mt-0.5">{checkOutDate}</p>
                <p className="text-xs text-slate-600 font-medium flex items-center gap-1.5 mt-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Check-out prior to 12:00 PM ({nights} {nights === 1 ? 'Night' : 'Nights'})
                </p>
              </div>
            </div>

            {/* 5. Itemized Invoice Breakdown */}
            <div className="border border-slate-200 rounded-2xl p-4 bg-white space-y-1.5 text-xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block pb-1 border-b border-slate-100">
                Itemized Invoice & Payment Summary
              </span>
              
              <div className="flex justify-between text-slate-600 pt-1">
                <span>Room Accommodation (₱{pricePerNight.toLocaleString()} × {nights} {nights === 1 ? 'night' : 'nights'})</span>
                <span className="font-semibold text-slate-900">₱{rawTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Government Tax & VAT (12% included)</span>
                <span>₱{vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-100">
                <span>Payment Method & Status</span>
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" /> {paymentMethod} &bull; <span className={paymentStatus === 'Completed' ? 'text-emerald-600' : 'text-amber-600'}>{paymentStatus}</span>
                </span>
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <div>
                  <span className="text-xs font-black text-slate-900">Total Amount</span>
                </div>
                <span className="text-lg font-black text-[#2563eb]">
                  ₱{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* 6. Official Hotel Policies */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563eb] shrink-0" />
                <span className="font-black uppercase tracking-wider text-[11px] text-slate-900">
                  Check-In Policies & Guidelines
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-slate-600 text-[11px] leading-relaxed">
                <li>
                  <strong className="text-slate-900 font-bold">Identification:</strong> A valid government-issued photo ID is mandatory upon check-in.
                </li>
                <li>
                  <strong className="text-slate-900 font-bold">Security Deposit:</strong> An incidental refundable deposit may be collected at front desk.
                </li>
                <li>
                  <strong className="text-slate-900 font-bold">Front-Desk Verification:</strong> Present this voucher or screen to the front desk associate for key issuance.
                </li>
              </ul>
            </div>

            {/* 7. Footer Stamp */}
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between text-[10px] text-slate-500 gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>Generated by AnaCom Web PMS &bull; Official Digital Dispatch</span>
                <span className="text-slate-300">&bull;</span>
                <span className="font-semibold text-slate-700">Timestamp: {currentTimestamp}</span>
              </div>
              <span className="font-mono font-bold text-slate-600">
                SEC-HASH: {voucherCode}-{Math.random().toString(36).substring(2, 8).toUpperCase()}
              </span>
            </div>

          </div>

          {/* Modal Footer Close (Hidden in Print) */}
          <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between no-print rounded-b-3xl">
            <span className="text-xs text-slate-500">
              Need help? Call front desk at <strong>{hotelPhone}</strong>
            </span>
            <div className="flex items-center gap-2">
              {showPrint && (
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl font-bold text-xs shadow-md shadow-blue-500/20 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-200 dark:bg-[#1e2d52] hover:bg-slate-300 dark:hover:bg-[#253560] text-slate-800 dark:text-slate-100 border border-transparent dark:border-[#27375e] rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>,
    document.body
  );
}
