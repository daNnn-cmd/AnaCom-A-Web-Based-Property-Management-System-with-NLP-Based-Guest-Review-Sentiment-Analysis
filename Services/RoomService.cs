using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class RoomService : IRoomService
    {
        private readonly ApplicationDbContext _context;

        public RoomService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<RoomResponseDto>> GetAllAsync(int? roomTypeId = null, int? hotelId = null)
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);

            var query = _context.Rooms
                .Include(r => r.RoomType)
                .Include(r => r.Bookings)
                    .ThenInclude(b => b.User)
                .AsQueryable();

            if (roomTypeId.HasValue && roomTypeId.Value > 0)
            {
                query = query.Where(r => r.RoomTypeId == roomTypeId.Value);
            }

            if (hotelId.HasValue && hotelId.Value > 0)
            {
                query = query.Where(r => r.RoomType.HotelId == hotelId.Value);
            }

            var rooms = await query
                .OrderBy(r => r.RoomNumber)
                .ToListAsync();

            // Evaluate room lifecycle and map response
            var responseList = new List<RoomResponseDto>();
            bool hasDbChanges = false;

            foreach (var room in rooms)
            {
                // Active non-cancelled bookings for this room
                var activeBookings = room.Bookings
                    .Where(b => b.Status != "Cancelled")
                    .OrderByDescending(b => b.BookingId)
                    .ToList();

                // Find active stay that has not been checked out
                var ongoingBooking = activeBookings
                    .FirstOrDefault(b => (b.Status == "CheckedIn" ||
                                         ((b.Status == "Confirmed" || b.Status == "Reserved" || b.Status == "Occupied") && b.CheckInDate <= today.AddDays(1)))
                                         && b.CheckOutDate >= today
                                         && b.Status != "Completed");

                Booking? currentStay = null;
                string calculatedStatus = room.Status;

                if (ongoingBooking != null)
                {
                    // If checkout date has already passed, automatically complete booking and release room to Available
                    if (ongoingBooking.CheckOutDate < today)
                    {
                        if (ongoingBooking.Status != "Completed")
                        {
                            ongoingBooking.Status = "Completed";
                            ongoingBooking.ActualCheckOutTime ??= DateTime.UtcNow;
                        }
                        calculatedStatus = "Available";
                        if (room.Status != "Maintenance" && room.Status != "Cleaning")
                        {
                            room.Status = "Available";
                            hasDbChanges = true;
                        }
                    }
                    else
                    {
                        // Booking is active! Room is Occupied until checkout
                        currentStay = ongoingBooking;
                        calculatedStatus = "Occupied";
                        if (room.Status != "Occupied" && room.Status != "Maintenance" && room.Status != "Cleaning")
                        {
                            room.Status = "Occupied";
                            hasDbChanges = true;
                        }
                    }
                }
                else
                {
                    // No active bookings: if room was Occupied or Reserved, reset to Available
                    if (room.Status == "Occupied" || room.Status == "Reserved")
                    {
                        calculatedStatus = "Available";
                        room.Status = "Available";
                        hasDbChanges = true;
                    }

                    // Check if upcoming booking exists within 7 days to display in dashboard
                    var upcoming = activeBookings.FirstOrDefault(b => b.Status == "Confirmed" && b.CheckInDate > today && b.CheckInDate <= today.AddDays(7));
                    if (upcoming != null)
                    {
                        currentStay = upcoming;
                    }
                }

                responseList.Add(new RoomResponseDto
                {
                    RoomId = room.RoomId,
                    RoomTypeId = room.RoomTypeId,
                    RoomNumber = room.RoomNumber,
                    FloorNumber = room.FloorNumber,
                    Status = calculatedStatus,
                    ImageUrl = room.ImageUrl ?? room.RoomType?.ImageUrl,
                    Images = room.RoomType?.Images,
                    HotelId = room.RoomType?.HotelId,
                    TypeName = room.RoomType?.TypeName,
                    PricePerNight = room.RoomType?.PricePerNight,
                    Capacity = room.RoomType?.Capacity,
                    IsArchived = room.IsArchived,
                    ArchivedAt = room.ArchivedAt,
                    CurrentBookingId = currentStay?.BookingId,
                    OccupiedBy = currentStay != null ? (currentStay.User?.FullName ?? currentStay.User?.Email) : null,
                    GuestEmail = currentStay?.User?.Email,
                    CheckInDate = currentStay?.CheckInDate,
                    CheckOutDate = currentStay?.CheckOutDate,
                    BookingStatus = currentStay?.Status,
                    ActualCheckInTime = currentStay?.ActualCheckInTime,
                    ActualCheckOutTime = currentStay?.ActualCheckOutTime
                });
            }

            if (hasDbChanges)
            {
                await _context.SaveChangesAsync();
            }

            return responseList;
        }

        public async Task<RoomResponseDto?> GetByIdAsync(int id)
        {
            var room = await _context.Rooms
                .Include(r => r.RoomType)
                .Include(r => r.Bookings)
                    .ThenInclude(b => b.User)
                .FirstOrDefaultAsync(r => r.RoomId == id);

            if (room == null) return null;

            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var activeBooking = room.Bookings
                .Where(b => b.Status != "Cancelled" && b.Status != "Completed" && b.CheckOutDate >= today)
                .Where(b => b.Status == "CheckedIn" || b.CheckInDate <= today.AddDays(1))
                .OrderByDescending(b => b.BookingId)
                .FirstOrDefault();

            string status = room.Status;
            if (activeBooking != null && status != "Maintenance" && status != "Cleaning")
            {
                status = "Occupied";
            }
            else if (status == "Occupied" || status == "Reserved")
            {
                status = "Available";
            }

            return new RoomResponseDto
            {
                RoomId = room.RoomId,
                RoomTypeId = room.RoomTypeId,
                RoomNumber = room.RoomNumber,
                FloorNumber = room.FloorNumber,
                Status = status,
                ImageUrl = room.ImageUrl ?? room.RoomType?.ImageUrl,
                Images = room.RoomType?.Images,
                HotelId = room.RoomType?.HotelId,
                TypeName = room.RoomType?.TypeName,
                PricePerNight = room.RoomType?.PricePerNight,
                Capacity = room.RoomType?.Capacity,
                IsArchived = room.IsArchived,
                ArchivedAt = room.ArchivedAt,
                CurrentBookingId = activeBooking?.BookingId,
                OccupiedBy = activeBooking != null ? (activeBooking.User?.FullName ?? activeBooking.User?.Email) : null,
                GuestEmail = activeBooking?.User?.Email,
                CheckInDate = activeBooking?.CheckInDate,
                CheckOutDate = activeBooking?.CheckOutDate,
                BookingStatus = activeBooking?.Status,
                ActualCheckInTime = activeBooking?.ActualCheckInTime,
                ActualCheckOutTime = activeBooking?.ActualCheckOutTime
            };
        }

        public async Task<IEnumerable<RoomTypeAvailabilityDto>> CheckAvailabilityAsync(int hotelId, DateOnly checkIn, DateOnly checkOut, int guests)
        {
            var roomTypes = await _context.RoomTypes
                .Include(rt => rt.Rooms)
                .Where(rt => rt.HotelId == hotelId && !rt.IsArchived)
                .ToListAsync();

            var result = new List<RoomTypeAvailabilityDto>();

            foreach (var rt in roomTypes)
            {
                var candidateRooms = rt.Rooms
                    .Where(r => !r.IsArchived && r.Status != "Maintenance")
                    .ToList();

                var availableIds = new List<int>();

                foreach (var r in candidateRooms)
                {
                    bool isBooked = await _context.Bookings
                        .Where(b => b.RoomId == r.RoomId && b.Status != "Cancelled")
                        .Where(b => b.Status != "Completed" || (b.ActualCheckOutTime != null && DateOnly.FromDateTime(b.ActualCheckOutTime.Value) > checkIn))
                        .Where(b => b.CheckInDate < checkOut && b.CheckOutDate > checkIn)
                        .AnyAsync();

                    if (!isBooked)
                    {
                        availableIds.Add(r.RoomId);
                    }
                }

                result.Add(new RoomTypeAvailabilityDto
                {
                    RoomTypeId = rt.RoomTypeId,
                    HotelId = rt.HotelId,
                    TypeName = rt.TypeName,
                    Description = rt.Description,
                    PricePerNight = rt.PricePerNight,
                    Capacity = rt.Capacity,
                    Amenities = rt.Amenities,
                    ImageUrl = rt.ImageUrl,
                    Images = rt.Images,
                    TotalRooms = candidateRooms.Count,
                    AvailableRoomsCount = availableIds.Count,
                    AvailableRoomIds = availableIds
                });
            }

            return result;
        }

        public async Task<RoomResponseDto> CreateAsync(CreateRoomDto dto)
        {
            var room = new Room
            {
                RoomTypeId = dto.RoomTypeId,
                RoomNumber = dto.RoomNumber,
                FloorNumber = dto.FloorNumber,
                Status = dto.Status,
                ImageUrl = dto.ImageUrl
            };

            _context.Rooms.Add(room);
            await _context.SaveChangesAsync();

            return await GetByIdAsync(room.RoomId) ?? new RoomResponseDto { RoomId = room.RoomId, RoomNumber = room.RoomNumber };
        }

        public async Task<RoomResponseDto?> UpdateAsync(int id, UpdateRoomDto dto)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return null;

            room.RoomTypeId = dto.RoomTypeId;
            room.RoomNumber = dto.RoomNumber;
            room.FloorNumber = dto.FloorNumber;
            room.Status = dto.Status;
            room.ImageUrl = dto.ImageUrl;

            await _context.SaveChangesAsync();

            return await GetByIdAsync(room.RoomId);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return false;

            room.IsArchived = true;
            room.ArchivedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> RestoreAsync(int id)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return false;

            room.IsArchived = false;
            room.ArchivedAt = null;

            await _context.SaveChangesAsync();
            return true;
        }
    }
}
