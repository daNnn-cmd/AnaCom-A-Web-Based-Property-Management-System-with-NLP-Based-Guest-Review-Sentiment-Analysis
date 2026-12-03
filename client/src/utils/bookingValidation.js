/**
 * Booking Stay Validation Utility
 * Enforces business rules:
 * 1. In-stay feedback can only be submitted during an active stay (between check-in and check-out dates, status CheckedIn/Confirmed).
 * 2. Reviews can only be written for a specific hotel where the guest is currently checked in between check-in and check-out dates.
 */

export function getPhilippineTodayString() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date()); // Returns "YYYY-MM-DD"
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Validates whether a booking is currently actively in-stay.
 * @param {object} booking - Booking object containing status, checkInDate, checkOutDate
 * @returns {{ isValid: boolean, reason: string }}
 */
export function validateActiveInStay(booking) {
  if (!booking) {
    return {
      isValid: false,
      reason: 'No reservation details provided.'
    };
  }

  const status = (booking.status || '').toLowerCase();

  if (status === 'completed') {
    return {
      isValid: false,
      reason: 'This reservation is already completed. In-stay feedback can only be submitted during an active stay.'
    };
  }

  if (status === 'cancelled') {
    return {
      isValid: false,
      reason: 'This reservation has been cancelled.'
    };
  }

  if (status !== 'checkedin' && status !== 'confirmed') {
    return {
      isValid: false,
      reason: `Reservation status is "${booking.status}". Only in-house guests with an active stay can submit feedback or reviews.`
    };
  }

  if (booking.checkInDate && booking.checkOutDate) {
    const todayStr = getPhilippineTodayString();
    const checkInStr = String(booking.checkInDate).slice(0, 10);
    const checkOutStr = String(booking.checkOutDate).slice(0, 10);

    if (todayStr < checkInStr) {
      return {
        isValid: false,
        reason: `Your stay has not started yet (Check-in date: ${checkInStr}). Submissions are only permitted between your check-in and check-out dates.`
      };
    }

    if (todayStr > checkOutStr) {
      return {
        isValid: false,
        reason: `Your stay has already ended (Check-out date: ${checkOutStr}). Submissions are only permitted during an active stay.`
      };
    }
  }

  return {
    isValid: true,
    reason: ''
  };
}

/**
 * Finds an active checked-in booking for a specific hotel.
 * @param {Array} userBookings - List of bookings for the user
 * @param {string|number} hotelId - The hotel ID to check against
 * @returns {object|null}
 */
export function findActiveCheckInForHotel(userBookings, hotelId) {
  if (!userBookings || !Array.isArray(userBookings) || userBookings.length === 0) {
    return null;
  }

  const targetHotelId = String(hotelId);

  return userBookings.find(b => {
    const matchesHotel = String(b.hotelId) === targetHotelId;
    if (!matchesHotel) return false;

    const check = validateActiveInStay(b);
    return check.isValid;
  }) || null;
}

/**
 * Adds or subtracts calendar days from a YYYY-MM-DD date string.
 * @param {string} dateStr - YYYY-MM-DD string
 * @param {number} days - Number of days to add
 * @returns {string} - YYYY-MM-DD
 */
export function addDaysToDateString(dateStr, days) {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const [year, month, day] = clean.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Checks review eligibility for a specific hotel based on user bookings.
 * Business Rule:
 * The guest can write a guest review after the end date of his reservation (checkOutDate),
 * but only for 2 days after his stay (checkOutDate <= today <= checkOutDate + 2 days).
 * Example: active stay is dated 23 to 25 -> can write a guest review till date 27.
 *
 * @param {Array} userBookings - List of bookings for the user
 * @param {string|number} hotelId - The hotel ID to check against
 * @returns {{
 *   canReview: boolean,
 *   booking: object|null,
 *   status: 'ELIGIBLE'|'STAY_NOT_ENDED'|'WINDOW_EXPIRED'|'NO_BOOKING',
 *   reason: string,
 *   checkOutDate: string|null,
 *   reviewDeadline: string|null
 * }}
 */
export function getReviewEligibilityForHotel(userBookings, hotelId) {
  if (!userBookings || !Array.isArray(userBookings) || userBookings.length === 0) {
    return {
      canReview: false,
      booking: null,
      status: 'NO_BOOKING',
      reason: 'Only verified guests who completed a stay at this hotel can write a review (within 2 days after checkout).',
      checkOutDate: null,
      reviewDeadline: null
    };
  }

  const targetHotelId = String(hotelId);
  const todayStr = getPhilippineTodayString();

  // Filter non-cancelled bookings for this hotel that have a valid checkout date
  const hotelBookings = userBookings.filter(b => {
    const matchesHotel = String(b.hotelId) === targetHotelId;
    const notCancelled = (b.status || '').toLowerCase() !== 'cancelled';
    return matchesHotel && notCancelled && b.checkOutDate;
  });

  if (hotelBookings.length === 0) {
    return {
      canReview: false,
      booking: null,
      status: 'NO_BOOKING',
      reason: 'Only verified guests who completed a stay at this hotel can write a review (within 2 days after checkout).',
      checkOutDate: null,
      reviewDeadline: null
    };
  }

  // 1. Check if any booking is currently inside the 2-day post-stay review window:
  // checkOutDate <= today <= checkOutDate + 2 days
  for (const b of hotelBookings) {
    const checkOutStr = String(b.checkOutDate).slice(0, 10);
    const deadlineStr = addDaysToDateString(checkOutStr, 2);

    if (todayStr >= checkOutStr && todayStr <= deadlineStr) {
      return {
        canReview: true,
        booking: b,
        status: 'ELIGIBLE',
        reason: `Your reservation checkout was on ${checkOutStr}. Your verified 2-day review window is open until ${deadlineStr}.`,
        checkOutDate: checkOutStr,
        reviewDeadline: deadlineStr
      };
    }
  }

  // 2. If none currently in window, check if there is an active/upcoming stay that has not ended yet
  const upcomingStay = hotelBookings.find(b => {
    const checkOutStr = String(b.checkOutDate).slice(0, 10);
    return todayStr < checkOutStr;
  });

  if (upcomingStay) {
    const checkOutStr = String(upcomingStay.checkOutDate).slice(0, 10);
    const deadlineStr = addDaysToDateString(checkOutStr, 2);
    return {
      canReview: false,
      booking: upcomingStay,
      status: 'STAY_NOT_ENDED',
      reason: `You can write a guest review after the end date of your reservation (${checkOutStr}) and up to 2 days after your stay (until ${deadlineStr}).`,
      checkOutDate: checkOutStr,
      reviewDeadline: deadlineStr
    };
  }

  // 3. If all stays have ended and their review windows have expired
  const latestPastStay = [...hotelBookings].sort((a, b) => 
    String(b.checkOutDate).localeCompare(String(a.checkOutDate))
  )[0];

  const pastCheckOutStr = String(latestPastStay.checkOutDate).slice(0, 10);
  const pastDeadlineStr = addDaysToDateString(pastCheckOutStr, 2);

  return {
    canReview: false,
    booking: latestPastStay,
    status: 'WINDOW_EXPIRED',
    reason: `The 2-day review window for your reservation (Checkout: ${pastCheckOutStr}) expired on ${pastDeadlineStr}. Reviews must be written within 2 days after checkout.`,
    checkOutDate: pastCheckOutStr,
    reviewDeadline: pastDeadlineStr
  };
}

