const API_BASE = typeof window !== 'undefined' && window.location.origin.includes('localhost:517')
  ? 'http://localhost:5148/api'
  : '/api';

// ── Auth Header Helper ──────────────────────────────
function authHeaders(extra = {}) {
  const token = sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

// ── Public Endpoints (no auth required) ─────────────

export async function checkDbStatus() {
  const res = await fetch(`${API_BASE}/db-check`);
  if (!res.ok) throw new Error('Database check failed');
  return res.json();
}

// Curated Davao property metadata to enrich database records
// Images stored locally in client/public/images/hotels/
const DAVAO_HOTEL_META = {
  1: {
    price: 4500, rating: 4.8, reviews: 245,
    image: '/images/hotels/marcopolo_exterior.jpg',
    images: [
      '/images/hotels/marcopolo_exterior.jpg',
      '/images/hotels/marcopolo_room.jpg',
    ],
    amenities: ['City View', 'Infinity Pool', 'Spa & Wellness', 'Free Breakfast', 'High-Speed WiFi', 'Airport Shuttle']
  },
  2: {
    price: 3800, rating: 4.6, reviews: 189,
    image: '/images/hotels/waterfront_exterior.jpg',
    images: [
      '/images/hotels/waterfront_exterior.jpg',
      '/images/hotels/waterfront_room.jpg',
      '/images/hotels/waterfront_villa.jpg',
    ],
    amenities: ['Private Beachfront', 'Outdoor Pool', 'Poolside Bar', 'Free Breakfast', 'Fitness Center']
  },
  3: {
    price: 2900, rating: 4.7, reviews: 156,
    image: '/images/hotels/seda_exterior.jpg',
    images: [
      '/images/hotels/seda_exterior.jpg',
      '/images/hotels/seda_room.jpg',
      '/images/hotels/seda_building.jpg',
    ],
    amenities: ['Lap Pool', 'Misto All-Day Dining', 'Executive Lounge', 'Fitness Center', 'High-Speed WiFi']
  },
  4: {
    price: 2100, rating: 4.4, reviews: 64,
    image: '/images/hotels/dleonor_exterior.jpg',
    images: [
      '/images/hotels/dleonor_exterior.jpg',
      '/images/hotels/dleonor_room.jpg',
      '/images/hotels/dleonor_bedroom.jpg',
    ],
    amenities: ['Wave Pool', 'Function Halls', 'Free Parking', 'Air Conditioning', 'Family Suites']
  },
  5: {
    price: 1950, rating: 4.5, reviews: 72,
    image: '/images/hotels/hotel_uno_exterior.jpg',
    images: [
      '/images/hotels/hotel_uno_exterior.jpg',
      '/images/hotels/hotel_uno_room.jpg',
    ],
    amenities: ['Downtown Location', 'Free Wi-Fi', 'Workstation', 'Hot Shower', 'Cable TV']
  },
  6: {
    price: 1150, rating: 4.3, reviews: 85,
    image: '/images/hotels/daylight_exterior.jpg',
    images: [
      '/images/hotels/daylight_exterior.jpg',
      '/images/hotels/daylight_room.jpg',
    ],
    amenities: ['Budget Friendly', 'Clean Rooms', 'High-Speed Wi-Fi', '24/7 Front Desk', 'AC']
  },
  7: {
    price: 1550, rating: 4.6, reviews: 92,
    image: '/images/hotels/greenwindows_room.jpg',
    images: [
      '/images/hotels/greenwindows_room.jpg',
      '/images/hotels/greenwindows_bedroom.jpg',
      '/images/hotels/greenwindows_exterior.jpg',
    ],
    amenities: ['Eco-Friendly', 'Poblacion Location', 'Solar Hot Shower', 'High-Speed Wi-Fi', 'Organic Coffee']
  }
};

export function formatHotelEntity(h) {
  const rawId = h.hotelId || h.id;
  const numId = parseInt(rawId, 10);
  const meta = DAVAO_HOTEL_META[numId] || {
    price: 2500, rating: 4.5, reviews: 50,
    image: '/images/hotels/marcopolo_exterior.jpg',
    images: ['/images/hotels/marcopolo_exterior.jpg'],
    amenities: ['High-Speed WiFi', 'Air Conditioning', 'Clean Linens', 'Private Bathroom']
  };

  const primaryImage = h.imageUrl || h.image || meta.image;

  let galleryImages = meta.images || [primaryImage];
  if (h.images) {
    try {
      const parsed = typeof h.images === 'string' ? JSON.parse(h.images) : h.images;
      if (Array.isArray(parsed) && parsed.length > 0) {
        galleryImages = parsed;
      }
    } catch {
      if (typeof h.images === 'string' && h.images.startsWith('/')) {
        galleryImages = [h.images];
      }
    }
  }
  if (!galleryImages.includes(primaryImage) && primaryImage) {
    galleryImages = [primaryImage, ...galleryImages];
  }

  const basePrice = (h.pricePerNight !== null && h.pricePerNight !== undefined && Number(h.pricePerNight) > 0)
    ? Number(h.pricePerNight)
    : (h.price ? Number(h.price) : meta.price);

  return {
    id: String(rawId),
    hotelId: String(rawId),
    tenantId: h.tenantId,
    name: h.hotelName || h.name || 'AnaCom Property',
    hotelName: h.hotelName || h.name || 'AnaCom Property',
    type: h.hotelType || h.type || 'Hotel',
    hotelType: h.hotelType || h.type || 'Hotel',
    location: h.address || h.location || 'Davao City',
    address: h.address || h.location || 'Davao City',
    city: h.city || 'Davao City',
    country: h.country || 'Philippines',
    description: h.description || meta.description || 'Experience authentic hospitality in Davao City with AnaCom verified accommodations.',
    isArchived: Boolean(h.isArchived),
    archivedAt: h.archivedAt,
    pricePerNight: basePrice,
    price: basePrice,
    rating: (h.rating !== undefined && h.rating !== null && !isNaN(Number(h.rating))) ? Number(h.rating) : 0,
    totalReviews: (h.totalReviews !== undefined && h.totalReviews !== null && !isNaN(Number(h.totalReviews))) ? Number(h.totalReviews) : 0,
    reviewsCount: (h.totalReviews !== undefined && h.totalReviews !== null && !isNaN(Number(h.totalReviews))) ? Number(h.totalReviews) : 0,
    image: primaryImage,
    imageUrl: primaryImage,
    images: galleryImages,
    amenities: meta.amenities,
    partnerId: `p${h.tenantId || rawId}`
  };
}

export async function uploadHotelPhoto(hotelId, file) {
  const formData = new FormData();
  formData.append('file', file);

  const token = sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');
  const headers = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = hotelId ? `${API_BASE}/hotels/${hotelId}/upload-photo` : `${API_BASE}/hotels/upload-photo`;
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Photo upload failed.' }));
    throw new Error(err.error || 'Photo upload failed.');
  }

  return res.json();
}


export async function fetchHotels(filterType = null) {
  const res = await fetch(`${API_BASE}/hotels`);
  if (!res.ok) throw new Error('Failed to fetch hotels from database');
  const data = await res.json();
  const list = Array.isArray(data) ? data : (data.value || []);
  const formatted = list.map(formatHotelEntity);

  if (filterType && filterType !== 'all') {
    const q = filterType.toLowerCase();
    return formatted.filter(h => {
      if (q === 'inn') return h.type.toLowerCase() === 'inn';
      if (q === 'hotel') return h.type.toLowerCase() === 'hotel' || h.type.toLowerCase() === 'resort';
      return h.type.toLowerCase() === q;
    });
  }
  return formatted;
}

export async function fetchHotelById(id) {
  const res = await fetch(`${API_BASE}/hotels/${id}`);
  if (!res.ok) throw new Error('Hotel not found in database');
  const data = await res.json();
  return formatHotelEntity(data);
}

export async function fetchRoomTypes(hotelId = null) {
  const url = hotelId ? `${API_BASE}/roomtypes?hotelId=${hotelId}` : `${API_BASE}/roomtypes`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch room types');
  const data = await res.json();
  const list = Array.isArray(data) ? data : (data.value || []);
  if (hotelId) {
    return list.filter(rt => String(rt.hotelId) === String(hotelId));
  }
  return list;
}

export async function fetchRoomTypesByHotel(hotelId) {
  return fetchRoomTypes(hotelId);
}

export async function createRoomType(data) {
  const res = await fetch(`${API_BASE}/roomtypes`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      hotelId: parseInt(data.hotelId, 10),
      typeName: data.typeName,
      description: data.description || '',
      pricePerNight: parseFloat(data.pricePerNight),
      capacity: parseInt(data.capacity, 10) || 2,
      amenities: Array.isArray(data.amenities) ? data.amenities.join(', ') : (data.amenities || ''),
      imageUrl: data.imageUrl || null,
      images: Array.isArray(data.images) ? JSON.stringify(data.images) : (data.images || null),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.title || 'Failed to create room type');
  }
  return res.json();
}

export async function updateRoomType(id, data) {
  const res = await fetch(`${API_BASE}/roomtypes/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({
      typeName: data.typeName,
      description: data.description || '',
      pricePerNight: parseFloat(data.pricePerNight),
      capacity: parseInt(data.capacity, 10) || 2,
      amenities: Array.isArray(data.amenities) ? data.amenities.join(', ') : (data.amenities || ''),
      imageUrl: data.imageUrl !== undefined ? data.imageUrl : null,
      images: Array.isArray(data.images) ? JSON.stringify(data.images) : (data.images !== undefined ? data.images : null),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.title || 'Failed to update room type');
  }
  return res.json();
}

export async function uploadRoomPhoto(file, roomTypeId = null) {
  const formData = new FormData();
  formData.append('file', file);
  const token = sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');
  const url = roomTypeId ? `${API_BASE}/roomtypes/${roomTypeId}/upload-photo` : `${API_BASE}/roomtypes/upload-photo`;
  const res = await fetch(url, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to upload room photo');
  }
  return res.json();
}

export async function deleteRoomPhoto(roomTypeId, photoUrl) {
  const res = await fetch(`${API_BASE}/roomtypes/${roomTypeId}/photos?photoUrl=${encodeURIComponent(photoUrl)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete room photo');
  }
  return res.json();
}

export async function setPrimaryRoomPhoto(roomTypeId, photoUrl) {
  const res = await fetch(`${API_BASE}/roomtypes/${roomTypeId}/primary-photo?photoUrl=${encodeURIComponent(photoUrl)}`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to set primary room photo');
  }
  return res.json();
}

export async function deleteRoomType(id) {
  const res = await fetch(`${API_BASE}/roomtypes/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete room type');
  return true;
}

export async function restoreRoomType(id) {
  const res = await fetch(`${API_BASE}/roomtypes/${id}/restore`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to restore room type');
  return true;
}

export async function fetchRooms(roomTypeId = null, hotelId = null) {
  const params = new URLSearchParams();
  if (roomTypeId) params.append('roomTypeId', roomTypeId);
  if (hotelId) params.append('hotelId', hotelId);
  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/rooms${query}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch rooms');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.value || []);
}

export async function fetchRoomsByRoomType(roomTypeId) {
  return fetchRooms(roomTypeId, null);
}

export async function fetchRoomAvailability(hotelId, checkIn, checkOut, guests = 1) {
  const params = new URLSearchParams({ hotelId });
  if (checkIn) params.append('checkIn', checkIn);
  if (checkOut) params.append('checkOut', checkOut);
  if (guests) params.append('guests', guests);
  const res = await fetch(`${API_BASE}/rooms/availability?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch room availability');
  return res.json();
}

export async function createRoom(data) {
  const res = await fetch(`${API_BASE}/rooms`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      roomTypeId: parseInt(data.roomTypeId, 10),
      roomNumber: String(data.roomNumber),
      floorNumber: data.floorNumber ? parseInt(data.floorNumber, 10) : 1,
      status: data.status || 'Available',
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.title || 'Failed to create room');
  }
  return res.json();
}

export async function updateRoom(id, data) {
  const res = await fetch(`${API_BASE}/rooms/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({
      roomTypeId: parseInt(data.roomTypeId, 10),
      roomNumber: String(data.roomNumber),
      floorNumber: data.floorNumber ? parseInt(data.floorNumber, 10) : 1,
      status: data.status,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.title || 'Failed to update room');
  }
  return res.json();
}

export async function deleteRoom(id) {
  const res = await fetch(`${API_BASE}/rooms/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete room');
  return true;
}

export async function restoreRoom(id) {
  const res = await fetch(`${API_BASE}/rooms/${id}/restore`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to restore room');
  return true;
}

// ── Auth API ────────────────────────────────────────

export async function registerUser(data) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Registration failed');
  }
  return res.json();
}

export async function loginUser(data) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Invalid email or password');
  }
  return res.json();
}

export async function googleLogin(data) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Google authentication failed');
  }
  return res.json();
}

export async function logoutUser() {
  try {
    const userStr = sessionStorage.getItem('anacom_user') || localStorage.getItem('anacom_user');
    const user = userStr ? JSON.parse(userStr) : null;
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId: user?.userId })
    });
  } catch (err) {
    console.warn('Logout API notification failed:', err);
  } finally {
    sessionStorage.removeItem('anacom_user');
    sessionStorage.removeItem('anacom_token');
    localStorage.removeItem('anacom_user');
    localStorage.removeItem('anacom_token');
  }
}

// ── Profile Management ──────────────────────────────

export async function uploadProfilePicture(file) {
  const formData = new FormData();
  formData.append('file', file);
  const token = sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');
  const res = await fetch(`${API_BASE}/auth/upload-avatar`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to upload profile picture');
  }
  return res.json();
}

export async function updateUserProfile(userId, profileData) {
  const res = await fetch(`${API_BASE}/auth/profile/${userId}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(profileData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update profile');
  }
  return res.json();
}

export async function fetchUserProfile(userId) {
  const res = await fetch(`${API_BASE}/auth/me/${userId}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch user profile');
  return res.json();
}

// ── Dashboard & NLP API (Authenticated) ─────────────

export async function fetchDashboardMetrics(hotelId = null) {
  const url = hotelId ? `${API_BASE}/dashboard/metrics?hotelId=${hotelId}` : `${API_BASE}/dashboard/metrics`;
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to load dashboard metrics');
  return res.json();
}

export async function analyzeNlp(textOrObj, sourceType = 'Review', language = 'auto') {
  let body;
  if (typeof textOrObj === 'object' && textOrObj !== null) {
    body = {
      text: textOrObj.text || '',
      sourceType: textOrObj.sourceType || textOrObj.context || 'Review',
      language: textOrObj.language || textOrObj.targetLanguage || 'auto'
    };
  } else {
    body = {
      text: textOrObj || '',
      sourceType: sourceType || 'Review',
      language: language || 'auto'
    };
  }

  const res = await fetch(`${API_BASE}/nlp/analyze`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'NLP analysis failed');
  }
  return res.json();
}

export async function translateText(text, targetLanguage = 'en', sourceLanguage = 'auto') {
  const res = await fetch(`${API_BASE}/nlp/translate`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, targetLanguage, sourceLanguage }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Translation failed');
  }
  return res.json();
}

export async function evaluateNlp() {
  const res = await fetch(`${API_BASE}/nlp/evaluate`, { headers: authHeaders() });
  if (!res.ok) throw new Error('NLP evaluation benchmark failed');
  return res.json();
}

// ── Feedback & Complaints API (Authenticated) ───────────

export async function fetchFeedbacks(status = null, urgency = null) {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (urgency) params.append('urgency', urgency);
  const res = await fetch(`${API_BASE}/feedback?${params.toString()}`, { headers: authHeaders() });
  if (!res.ok) {
    const fallbackRes = await fetch(`${API_BASE}/complaints?${params.toString()}`, { headers: authHeaders() });
    if (!fallbackRes.ok) throw new Error('Failed to fetch feedback');
    return fallbackRes.json();
  }
  return res.json();
}
export const fetchComplaints = fetchFeedbacks;

export async function fetchFeedbackById(id) {
  const res = await fetch(`${API_BASE}/feedback/${id}`, { headers: authHeaders() });
  if (!res.ok) {
    const fallbackRes = await fetch(`${API_BASE}/complaints/${id}`, { headers: authHeaders() });
    if (!fallbackRes.ok) throw new Error('Feedback not found');
    return fallbackRes.json();
  }
  return res.json();
}
export const fetchComplaintById = fetchFeedbackById;

export async function fetchFeedbacksByHotel(hotelId) {
  const res = await fetch(`${API_BASE}/feedback/hotel/${hotelId}`, { headers: authHeaders() });
  if (!res.ok) {
    const fallbackRes = await fetch(`${API_BASE}/complaints/hotel/${hotelId}`, { headers: authHeaders() });
    if (!fallbackRes.ok) throw new Error('Failed to fetch hotel feedback');
    return fallbackRes.json();
  }
  return res.json();
}
export const fetchComplaintsByHotel = fetchFeedbacksByHotel;

export async function fetchFeedbacksByUser(userId) {
  const res = await fetch(`${API_BASE}/feedback/user/${userId}`, { headers: authHeaders() });
  if (!res.ok) {
    const fallbackRes = await fetch(`${API_BASE}/complaints/user/${userId}`, { headers: authHeaders() });
    if (!fallbackRes.ok) throw new Error('Failed to fetch user feedback');
    return fallbackRes.json();
  }
  return res.json();
}
export const fetchComplaintsByUser = fetchFeedbacksByUser;

export async function submitFeedback(data) {
  const res = await fetch(`${API_BASE}/feedback`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    if (res.status === 400 && errData.error) {
      throw new Error(errData.error);
    }
    const fallbackRes = await fetch(`${API_BASE}/complaints`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    if (!fallbackRes.ok) {
      const fbErr = await fallbackRes.json().catch(() => ({}));
      throw new Error(fbErr.error || errData.error || 'Failed to submit feedback');
    }
    return fallbackRes.json();
  }
  return res.json();
}
export const submitComplaint = submitFeedback;

export async function updateFeedbackStatus(id, status, resolutionNotes = '') {
  const res = await fetch(`${API_BASE}/feedback/${id}/status`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ status, resolutionNotes }),
  });
  if (!res.ok) {
    let errMsg = '';
    try {
      const data = await res.json();
      errMsg = data?.error || data?.message || '';
    } catch { /* ignore */ }
    const fallbackRes = await fetch(`${API_BASE}/complaints/${id}/status`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status, resolutionNotes }),
    });
    if (!fallbackRes.ok) {
      let fbMsg = errMsg;
      try {
        const fbData = await fallbackRes.json();
        fbMsg = fbData?.error || fbData?.message || fbMsg;
      } catch { /* ignore */ }
      throw new Error(fbMsg || 'Failed to update feedback status');
    }
    return true;
  }
  return true;
}
export const updateComplaintStatus = updateFeedbackStatus;

export async function uploadFeedbackPhoto(file) {
  const formData = new FormData();
  formData.append('file', file);
  const token = sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');
  const res = await fetch(`${API_BASE}/feedback/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    const fallbackRes = await fetch(`${API_BASE}/complaints/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!fallbackRes.ok) throw new Error('Failed to upload photo');
    return fallbackRes.json();
  }
  return res.json();
}
export const uploadComplaintPhoto = uploadFeedbackPhoto;

// ── Reviews API (Authenticated) ─────────────────────

export async function fetchReviews() {
  const res = await fetch(`${API_BASE}/reviews`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch reviews');
  return res.json();
}

export async function submitReview(data) {
  const res = await fetch(`${API_BASE}/reviews`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || errData.message || 'Failed to submit review');
  }
  return res.json();
}

// ── Booking API (Authenticated) ─────────────────────

export async function fetchUserBookings(userId) {
  const res = await fetch(`${API_BASE}/bookings/user/${userId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch bookings');
  return res.json();
}

export async function fetchHotelBookings(hotelId) {
  const res = await fetch(`${API_BASE}/bookings/hotel/${hotelId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch hotel bookings');
  return res.json();
}

export async function fetchAllBookings() {
  const res = await fetch(`${API_BASE}/bookings`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch bookings');
  return res.json();
}

export async function createBooking(data) {
  const res = await fetch(`${API_BASE}/bookings`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create booking');
  }
  return res.json();
}

export async function createPublicBooking(data) {
  const res = await fetch(`${API_BASE}/bookings/public-booking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to complete booking reservation');
  }
  return res.json();
}

export async function checkInBooking(id) {
  const res = await fetch(`${API_BASE}/bookings/${id}/check-in`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to check in guest');
  }
  return res.json();
}

export async function earlyCheckoutBooking(id, actualCheckOutTime = null, notes = '') {
  const res = await fetch(`${API_BASE}/bookings/${id}/early-checkout`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ actualCheckOutTime, notes }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to process early checkout');
  }
  return res.json();
}

export async function extendStayBooking(id, newCheckOutDate) {
  const res = await fetch(`${API_BASE}/bookings/${id}/extend-stay`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ newCheckOutDate }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to extend stay reservation');
  }
  return res.json();
}

export async function checkRoomOverlap(roomId, checkIn, checkOut, excludeBookingId = null) {
  const params = new URLSearchParams({ roomId, checkIn, checkOut });
  if (excludeBookingId) params.append('excludeBookingId', excludeBookingId);
  const res = await fetch(`${API_BASE}/bookings/check-availability?${params.toString()}`);
  if (!res.ok) return { isAvailable: false };
  return res.json();
}

export async function createPayment(data) {
  const res = await fetch(`${API_BASE}/payments`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create payment');
  }
  return res.json();
}

// ── Notifications API (Authenticated) ───────────────

export async function fetchNotifications(userId) {
  const res = await fetch(`${API_BASE}/notifications/user/${userId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch notifications');
  return res.json();
}

export async function fetchNotificationsByHotel(hotelId, userId) {
  const query = userId ? `?userId=${userId}` : '';
  const res = await fetch(`${API_BASE}/notifications/hotel/${hotelId}${query}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch hotel notifications');
  return res.json();
}

export async function markNotificationRead(id) {
  const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to mark notification as read');
  return true;
}

export async function markAllNotificationsReadByHotel(hotelId, userId) {
  const query = userId ? `?userId=${userId}` : '';
  const res = await fetch(`${API_BASE}/notifications/read-all/hotel/${hotelId}${query}`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to mark all notifications as read');
  return true;
}

// ── Admin: Users API (Admin Only) ───────────────────

export async function fetchUsers() {
  const res = await fetch(`${API_BASE}/users`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function createUser(data) {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.error || err.title || 'Failed to create user');
  }
  return res.json();
}

export async function updateUser(id, data) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update user');
  return true;
}

export async function deleteUser(id) {
  return archiveUser(id);
}

export async function archiveUser(id) {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to archive user');
  return true;
}

export async function restoreUser(id) {
  const res = await fetch(`${API_BASE}/users/${id}/restore`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to restore user');
  return true;
}

// ── Admin: Hotels CRUD (Admin Only for write) ───────

export async function createHotel(data) {
  const res = await fetch(`${API_BASE}/hotels`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.error || err.title || 'Failed to create property');
  }
  const created = await res.json();
  return formatHotelEntity(created);
}

export async function updateHotel(id, data) {
  const res = await fetch(`${API_BASE}/hotels/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to update hotel property.' }));
    throw new Error(err.message || err.error || 'Failed to update hotel property.');
  }
  const result = await res.json().catch(() => null);
  return result ? formatHotelEntity(result) : true;
}

export async function deleteHotel(id) {
  return archiveHotel(id);
}

export async function archiveHotel(id) {
  const res = await fetch(`${API_BASE}/hotels/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to archive hotel');
  return true;
}

export async function restoreHotel(id) {
  const res = await fetch(`${API_BASE}/hotels/${id}/restore`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to restore hotel');
  return true;
}

// ── Admin: Tenants API ──────────────────────────────

export async function fetchTenants() {
  const res = await fetch(`${API_BASE}/tenants`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch tenants');
  return res.json();
}

// ── Admin: Audit Logs ───────────────────────────────

export async function fetchAuditLogs() {
  const res = await fetch(`${API_BASE}/auditlogs`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch audit logs');
  return res.json();
}

// ── Admin: Loyalty Tiers ────────────────────────────

export async function fetchLoyaltyTiers() {
  const res = await fetch(`${API_BASE}/loyaltytiers`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch loyalty tiers');
  return res.json();
}

export async function createLoyaltyTier(data) {
  const res = await fetch(`${API_BASE}/loyaltytiers`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Failed to create loyalty tier');
  }
  return res.json();
}

export async function updateLoyaltyTier(id, data) {
  const res = await fetch(`${API_BASE}/loyaltytiers/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Failed to update loyalty tier');
  }
  return res.json();
}

export async function deleteLoyaltyTier(id) {
  const res = await fetch(`${API_BASE}/loyaltytiers/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete loyalty tier');
  return true;
}

// ── Admin: User Loyalty ─────────────────────────────

export async function fetchUserLoyalties() {
  const res = await fetch(`${API_BASE}/userloyalty`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch user loyalties');
  return res.json();
}

export async function createUserLoyalty(data) {
  const res = await fetch(`${API_BASE}/userloyalty`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Failed to enroll guest in loyalty');
  }
  return res.json();
}

export async function updateUserLoyalty(id, data) {
  const res = await fetch(`${API_BASE}/userloyalty/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Failed to update loyalty record');
  }
  return res.json();
}

export async function deleteUserLoyalty(id) {
  const res = await fetch(`${API_BASE}/userloyalty/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete loyalty record');
  return true;
}

export async function fetchMyLoyaltyStatus() {
  const res = await fetch(`${API_BASE}/userloyalty/my-status`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch my loyalty status');
  return res.json();
}

export async function fetchUserLoyaltyByUserId(userId) {
  const res = await fetch(`${API_BASE}/userloyalty/user/${userId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to fetch user loyalty record');
  return res.json();
}




// ── Email OTP Two-Factor Authentication ─────────────────

export async function otpSend(email) {
  const res = await fetch(`${API_BASE}/auth/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to send code');
  }
  return res.json();
}

export async function otpVerify(email, code) {
  const res = await fetch(`${API_BASE}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Invalid code');
  }
  return res.json();
}
