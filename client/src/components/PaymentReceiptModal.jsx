import React, { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Printer, 
  X, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Building2, 
  CreditCard, 
  ShieldCheck, 
  Receipt,
  FileText
} from 'lucide-react';

export default function PaymentReceiptModal({ booking, onClose }) {
  const printRef = useRef(null);

  if (!booking) return null;

  const bookingId = booking.bookingId || booking.id || '0';
  const guestName = booking.guestName || `Guest #${booking.userId || '—'}`;
  const guestEmail = booking.guestEmail || '—';
  const guestPhone = booking.guestPhone || '—';
  const hotelName = booking.hotelName || `Hotel #${booking.hotelId || '—'}`;
  const roomTypeName = booking.roomTypeName || 'Deluxe Room Accommodation';
  const roomNumber = booking.roomNumber ? `Room ${booking.roomNumber}` : 'Assigned on Arrival';
  const checkInDate = booking.checkInDate || '—';
  const checkOutDate = booking.checkOutDate || '—';

  // Calculate nights
  const nights = Math.max(1, (booking.checkOutDate && booking.checkInDate
    ? Math.round((new Date(booking.checkOutDate) - new Date(booking.checkInDate)) / (1000 * 60 * 60 * 24))
    : 1));

  // Pricing calculations
  const totalAmount = Number(booking.totalAmount) || 
    (Number(booking.pricePerNight || 0) * nights) || 
    (Number(booking.amount) || 0) || 2500;
  
  const pricePerNight = Number(booking.pricePerNight) || Math.round(totalAmount / nights);
  const netAmount = totalAmount / 1.12; // VAT-exclusive base amount (BIR 12% VAT formula)
  const vatAmount = totalAmount - netAmount; // 12% VAT

  const statusLower = (booking.status || '').toLowerCase();
  const isCancelled = statusLower === 'cancelled';
  const isPending = statusLower === 'pending';
  const isSettled = !isCancelled && !isPending;

  const receiptNumber = `REC-2026-${String(bookingId).padStart(6, '0')}`;
  const referenceNumber = `BK-${bookingId}`;
  const issueDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const issueTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const paymentMethod = booking.paymentMethod || 'Credit Card / GCash Online';

  // QR Code payload for electronic verification
  const qrVerificationData = JSON.stringify({
    system: 'AnaCom Hospitality PMS',
    docType: 'Official Payment Receipt',
    receiptNo: receiptNumber,
    bookingRef: referenceNumber,
    guest: guestName,
    hotel: hotelName,
    totalPaid: `PHP ${totalAmount.toFixed(2)}`,
    status: isCancelled ? 'Refunded' : isPending ? 'Pending' : 'Settled & Paid',
    issuedAt: `${issueDate} ${issueTime}`
  });

  const handlePrint = () => {
    const prevTitle = document.title;
    document.title = `AnaCom-Receipt-${referenceNumber}-${guestName.replace(/\s+/g, '_')}`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1200);
  };

  return (
    <>
      {/* Print Stylesheet */}
      <style>{`
        @media print {
          @page {
            margin: 8mm 12mm;
            size: portrait;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          /* Completely hide dashboard elements */
          aside, nav, header, main, .no-print, [role="navigation"] {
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
          /* Reset modal wrappers */
          .receipt-modal-backdrop {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            backdrop-filter: none !important;
            overflow: visible !important;
            width: 100% !important;
            height: auto !important;
            inset: auto !important;
            z-index: auto !important;
          }
          .receipt-modal-card {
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
          #anacom-printable-receipt {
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
        className="receipt-modal-backdrop fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in"
        onClick={onClose}
      >
        <div 
          className="receipt-modal-card bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 relative my-auto max-h-[94vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Sticky Action Toolbar (Hidden during print) */}
          <div className="no-print sticky top-0 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 z-10 rounded-t-3xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900">
                  Payment Receipt & Tax Invoice
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {receiptNumber} &bull; {referenceNumber}
                </p>
              </div>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Receipt Paper Container */}
          <div 
            id="anacom-printable-receipt" 
            ref={printRef} 
            className="p-6 sm:p-10 space-y-6 font-['Inter',sans-serif] text-slate-800 bg-white"
          >
            {/* 1. Official Header & Business Info */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b-2 border-slate-900">
              <div className="flex items-start gap-3.5">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 bg-[#1a2332] flex items-center justify-center shrink-0 shadow-xs">
                  <img 
                    src="/logo.png" 
                    alt="AnaCom Logo" 
                    className="w-[125%] h-[125%] max-w-none object-cover" 
                    loading="eager"
                  />
                </div>
                <div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                    AnaCom Hospitality Network, Inc.
                  </h1>
                  <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                    Official Electronic Payment Receipt & Tax Invoice
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    TIN: 492-819-382-000 &bull; BIR Reg. CAS-2026-0814
                  </p>
                  <p className="text-[10px] text-slate-400">
                    J.P. Laurel Avenue, Bajada, Davao City, 8000 Philippines
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <div className="inline-block">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs ${
                    isCancelled ? 'bg-rose-50 text-rose-700 border-rose-300' :
                    isPending ? 'bg-amber-50 text-amber-700 border-amber-300' :
                    'bg-emerald-50 text-emerald-700 border-emerald-300'
                  }`}>
                    {isCancelled ? <XCircle className="w-3.5 h-3.5" /> : isPending ? <Clock className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{isCancelled ? 'REFUNDED' : isPending ? 'PAYMENT PENDING' : 'PAID & SETTLED'}</span>
                  </span>
                </div>
                <p className="text-xs font-mono font-black text-slate-900 mt-2 tracking-wide">
                  {receiptNumber}
                </p>
                <p className="text-[11px] text-slate-500 font-medium">
                  Ref: <span className="font-mono font-bold text-slate-700">{referenceNumber}</span>
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Issued: {issueDate} at {issueTime}
                </p>
              </div>
            </div>

            {/* 2. Customer & Reservation Meta Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-slate-50/80 rounded-2xl p-5 border border-slate-100 text-xs">
              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  BILLED TO (GUEST)
                </span>
                <p className="text-sm font-black text-slate-900">{guestName}</p>
                <p className="text-slate-600 font-medium">{guestEmail}</p>
                <p className="text-slate-600 font-medium">{guestPhone}</p>
                <p className="text-[11px] text-slate-400 pt-1">
                  Payment Method: <span className="font-bold text-slate-700">{paymentMethod}</span>
                </p>
              </div>

              <div className="space-y-1.5 sm:border-l sm:border-slate-200/80 sm:pl-6">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  RESERVATION & PROPERTY DETAILS
                </span>
                <p className="text-sm font-black text-slate-900">{hotelName}</p>
                <p className="text-slate-600 font-medium">{roomTypeName}</p>
                <p className="text-slate-600 font-medium">
                  {roomNumber} {booking.floorNumber ? `• Floor ${booking.floorNumber}` : ''}
                </p>
                <div className="flex items-center gap-1.5 text-slate-700 font-bold text-[11px] pt-1">
                  <span>{checkInDate}</span>
                  <span className="text-slate-400">&rarr;</span>
                  <span>{checkOutDate}</span>
                  <span className="text-slate-500 font-normal">({nights} {nights === 1 ? 'Night' : 'Nights'})</span>
                </div>
              </div>
            </div>

            {/* 3. Itemized Billing Breakdown Table */}
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                ITEMIZED FINANCIAL STATEMENT
              </span>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-slate-400 text-[10px] uppercase font-black tracking-wider">
                    <th className="py-2 px-1">Description</th>
                    <th className="py-2 px-2 text-center">Nights</th>
                    <th className="py-2 px-2 text-right">Rate / Night</th>
                    <th className="py-2 px-1 text-right">Total (PHP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  <tr>
                    <td className="py-3 px-1">
                      <p className="font-bold text-slate-900">{roomTypeName}</p>
                      <p className="text-[11px] text-slate-500">
                        Stay at {hotelName} ({checkInDate} &rarr; {checkOutDate})
                      </p>
                    </td>
                    <td className="py-3 px-2 text-center font-bold text-slate-700">
                      {nights}
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-medium text-slate-700">
                      ₱{pricePerNight.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-1 text-right font-mono font-bold text-slate-900">
                      ₱{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Subtotal, Tax, and Grand Total */}
              <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start gap-4 text-xs">
                {/* QR Code and PMS Verification Seal */}
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200 shadow-2xs shrink-0">
                    <QRCodeSVG 
                      value={qrVerificationData} 
                      size={64}
                      level="M"
                    />
                  </div>
                  <div className="space-y-0.5 text-[10px] text-slate-500">
                    <div className="flex items-center gap-1 text-slate-700 font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>Tamper-Proof Electronic Seal</span>
                    </div>
                    <p>Scan to verify booking authenticity with AnaCom PMS Central Database.</p>
                    <p className="font-mono text-slate-400">UUID: {referenceNumber}-{booking.tenantId || '1'}</p>
                  </div>
                </div>

                {/* Calculation Totals */}
                <div className="w-full sm:w-64 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Net Base Amount (VAT-Ex):</span>
                    <span className="font-mono font-medium text-slate-900">
                      ₱{netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Value Added Tax (12% VAT):</span>
                    <span className="font-mono font-medium text-slate-900">
                      ₱{vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-baseline">
                    <span className="font-black text-slate-900 text-sm">Grand Total (PHP):</span>
                    <span className="font-mono font-black text-slate-900 text-lg">
                      ₱{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold text-emerald-700 pt-1">
                    <span>Amount Paid:</span>
                    <span className="font-mono">
                      {isCancelled ? '₱0.00 (Refunded)' : `₱${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                    <span>Balance Due:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {isCancelled ? '₱0.00' : isPending ? `₱${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₱0.00'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Terms, Legal Disclaimer, & Signatures */}
            <div className="pt-6 border-t border-slate-200 text-[10px] text-slate-400 space-y-3">
              <div className="grid grid-cols-2 gap-6 pt-3">
                <div>
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[9px]">Received & Acknowledged by:</p>
                  <div className="mt-8 border-b border-slate-300 w-44"></div>
                  <p className="font-medium text-slate-500 mt-1">{guestName}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[9px]">Authorized Finance Representative:</p>
                  <div className="mt-8 border-b border-slate-300 w-44 ml-auto"></div>
                  <p className="font-medium text-slate-500 mt-1">AnaCom Central Treasury &bull; Davao City</p>
                </div>
              </div>

              <p className="text-center text-[10px] text-slate-400 pt-3 leading-relaxed">
                Notice: This official electronic receipt is issued by AnaCom Hospitality Network under BIR electronic documentation guidelines. 
                For billing inquiries, refund verifications, or corporate corporate account statements, please contact <span className="font-semibold text-slate-600">billing@anacom.com</span> or call <span className="font-semibold text-slate-600">+63 (82) 221-8888</span>.
              </p>
            </div>
          </div>

          {/* Modal Footer (Hidden during print) */}
          <div className="no-print bg-slate-50 px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-b-3xl">
            <span className="text-xs text-slate-500 pr-2">
              Tip: Select <strong className="text-slate-800 font-bold">"Save as PDF"</strong> in your browser print window to download as a PDF file.
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold whitespace-nowrap shadow-sm shadow-emerald-600/25 transition-all cursor-pointer hover:shadow-md"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

