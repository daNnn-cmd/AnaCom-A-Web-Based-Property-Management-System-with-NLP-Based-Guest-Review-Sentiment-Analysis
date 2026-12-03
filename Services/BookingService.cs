using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AnaComsystem.Services
{
    public class BookingService : IBookingService
    {
        private readonly ApplicationDbContext _context;
        private readonly IAuditLogService _auditLogService;
        private readonly IConfiguration _configuration;
        private readonly IUserLoyaltyService _userLoyaltyService;

        public BookingService(
            ApplicationDbContext context,
            IAuditLogService auditLogService,
            IConfiguration configuration,
            IUserLoyaltyService userLoyaltyService)
        {
            _context = context;
            _auditLogService = auditLogService;
            _configuration = configuration;
            _userLoyaltyService = userLoyaltyService;
        }

        public async Task<IEnumerable<BookingResponseDto>> GetAllAsync()
        {
            var bookings = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .Include(b => b.Payments)
                .OrderByDescending(b => b.BookingDate)
                .ThenByDescending(b => b.BookingId)
                .ToListAsync();

            return bookings.Select(MapToResponse);
        }

        public async Task<BookingResponseDto?> GetByIdAsync(int id)
        {
            var booking = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .Include(b => b.Payments)
                .FirstOrDefaultAsync(b => b.BookingId == id);
            return booking == null ? null : MapToResponse(booking);
        }

        public async Task<IEnumerable<BookingResponseDto>> GetByUserIdAsync(int userId)
        {
            var bookings = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .Include(b => b.Payments)
                .Where(b => b.UserId == userId)
                .OrderByDescending(b => b.BookingDate)
                .ToListAsync();

            return bookings.Select(MapToResponse);
        }

        public async Task<IEnumerable<BookingResponseDto>> GetByHotelIdAsync(int hotelId)
        {
            var bookings = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .Include(b => b.Payments)
                .Where(b => b.Room.RoomType.HotelId == hotelId)
                .OrderByDescending(b => b.BookingDate)
                .ToListAsync();

            return bookings.Select(MapToResponse);
        }

        public async Task<bool> IsRoomAvailableAsync(int roomId, DateOnly checkIn, DateOnly checkOut, int? excludeBookingId = null)
        {
            var room = await _context.Rooms.FindAsync(roomId);
            if (room == null || room.IsArchived || room.Status == "Maintenance")
                return false;

            var overlapping = await _context.Bookings
                .Where(b => b.RoomId == roomId)
                .Where(b => excludeBookingId == null || b.BookingId != excludeBookingId.Value)
                .Where(b => b.Status != "Cancelled")
                .Where(b => b.Status != "Completed" || (b.ActualCheckOutTime != null && DateOnly.FromDateTime(b.ActualCheckOutTime.Value) > checkIn))
                .Where(b => b.CheckInDate < checkOut && b.CheckOutDate > checkIn)
                .AnyAsync();

            return !overlapping;
        }

        public async Task<BookingResponseDto> CreateAsync(CreateBookingDto dto)
        {
            if (dto.CheckOutDate <= dto.CheckInDate)
                throw new ArgumentException("CheckOutDate must be after CheckInDate.");

            int roomId = dto.RoomId ?? 0;

            // Auto-assign room from room type if RoomId not explicitly chosen
            if (roomId <= 0 && dto.RoomTypeId.HasValue && dto.RoomTypeId.Value > 0)
            {
                var candidateRooms = await _context.Rooms
                    .Where(r => r.RoomTypeId == dto.RoomTypeId.Value && !r.IsArchived && r.Status != "Maintenance")
                    .ToListAsync();

                foreach (var cand in candidateRooms)
                {
                    if (await IsRoomAvailableAsync(cand.RoomId, dto.CheckInDate, dto.CheckOutDate))
                    {
                        roomId = cand.RoomId;
                        break;
                    }
                }

                if (roomId <= 0)
                    throw new ArgumentException("No rooms available for the selected dates in this room category.");
            }

            if (!await IsRoomAvailableAsync(roomId, dto.CheckInDate, dto.CheckOutDate))
                throw new ArgumentException("The selected room is not available for the requested dates.");

            // Resolve User
            int userId = dto.UserId ?? 0;
            if (userId <= 0 && !string.IsNullOrWhiteSpace(dto.GuestEmail))
            {
                var emailNorm = dto.GuestEmail.Trim().ToLower();
                var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == emailNorm);
                if (user == null)
                {
                    user = new User
                    {
                        TenantId = 1,
                        FullName = $"{dto.GuestFirstName} {dto.GuestLastName}".Trim(),
                        Email = emailNorm,
                        Phone = dto.GuestPhone?.Trim(),
                        PasswordHash = BCrypt.Net.BCrypt.HashPassword(!string.IsNullOrWhiteSpace(dto.Password) ? dto.Password : "Guest123!"),
                        Role = "Guest",
                        CreatedAt = DateTime.UtcNow
                    };
                    _context.Users.Add(user);
                    await _context.SaveChangesAsync();
                }
                userId = user.UserId;
            }

            if (userId <= 0)
                throw new ArgumentException("Valid UserId or Guest details must be provided.");

            var booking = new Booking
            {
                UserId = userId,
                RoomId = roomId,
                CheckInDate = dto.CheckInDate,
                CheckOutDate = dto.CheckOutDate,
                Adults = dto.Adults,
                Children = dto.Children,
                Status = dto.Status ?? "Confirmed",
                BookingDate = DateTime.UtcNow
            };

            _context.Bookings.Add(booking);
            await _context.SaveChangesAsync();

            // Reload with navigation properties
            var created = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .FirstAsync(b => b.BookingId == booking.BookingId);

            // Award loyalty points based on booking spend (1 point per ₱10 spent)
            try
            {
                var roomRate = created.Room?.RoomType?.PricePerNight ?? 0;
                var stayNights = Math.Max(1, booking.CheckOutDate.DayNumber - booking.CheckInDate.DayNumber);
                var estimatedSpend = roomRate * stayNights;
                var earnedPoints = (int)Math.Floor(estimatedSpend / 10m);
                if (earnedPoints > 0)
                {
                    await _userLoyaltyService.AwardPointsAsync(userId, earnedPoints, $"Booking reservation #{booking.BookingId}");
                }
            }
            catch
            {
                // Non-blocking for reservation flow
            }

            return MapToResponse(created);
        }

        public async Task<BookingResponseDto> CreatePublicBookingAsync(PublicBookingDto dto, string ip)
        {
            if (dto.CheckOutDate <= dto.CheckInDate)
                throw new ArgumentException("Check-out date must be after check-in date.");

            if (dto.CheckInDate < DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)))
                throw new ArgumentException("Check-in date cannot be in the past.");

            var emailNorm = dto.GuestEmail.Trim().ToLower();
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == emailNorm);
            bool isNewUser = false;

            if (user == null)
            {
                var passwordToHash = !string.IsNullOrWhiteSpace(dto.Password) ? dto.Password : "Guest123!";
                user = new User
                {
                    TenantId = 1,
                    FullName = $"{dto.GuestFirstName.Trim()} {dto.GuestLastName.Trim()}".Trim(),
                    Email = emailNorm,
                    Phone = dto.GuestPhone?.Trim(),
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(passwordToHash),
                    Role = "Guest",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Users.Add(user);
                await _context.SaveChangesAsync();
                isNewUser = true;

                await _auditLogService.LogActionAsync(user.UserId, user.Email, "Guest", "Guest Registration", $"Registered guest account during booking for {user.FullName}", ip);
            }
            else if (user.IsArchived)
            {
                throw new ArgumentException("The account associated with this email has been deactivated. Please contact support.");
            }

            // Determine physical room
            int roomId = dto.RoomId ?? 0;
            if (roomId > 0)
            {
                if (!await IsRoomAvailableAsync(roomId, dto.CheckInDate, dto.CheckOutDate))
                    throw new ArgumentException("The selected room is no longer available for the requested dates.");
            }
            else
            {
                // Find first available room in RoomType
                var candidateRooms = await _context.Rooms
                    .Where(r => r.RoomTypeId == dto.RoomTypeId && !r.IsArchived && r.Status != "Maintenance")
                    .ToListAsync();

                foreach (var cand in candidateRooms)
                {
                    if (await IsRoomAvailableAsync(cand.RoomId, dto.CheckInDate, dto.CheckOutDate))
                    {
                        roomId = cand.RoomId;
                        break;
                    }
                }

                if (roomId <= 0)
                    throw new ArgumentException("No rooms available for the selected dates in this category.");
            }

            var booking = new Booking
            {
                UserId = user.UserId,
                RoomId = roomId,
                CheckInDate = dto.CheckInDate,
                CheckOutDate = dto.CheckOutDate,
                Adults = Math.Max(1, dto.Adults),
                Children = Math.Max(0, dto.Children),
                Status = "Confirmed",
                BookingDate = DateTime.UtcNow
            };

            _context.Bookings.Add(booking);

            var assignedRoom = await _context.Rooms.FindAsync(roomId);
            if (assignedRoom != null && assignedRoom.Status != "Maintenance")
            {
                assignedRoom.Status = "Occupied";
            }

            await _context.SaveChangesAsync();

            // Load full booking entity
            var created = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .FirstAsync(b => b.BookingId == booking.BookingId);

            // Create payment record if applicable
            var price = created.Room?.RoomType?.PricePerNight ?? 0;
            var nights = Math.Max(1, dto.CheckOutDate.DayNumber - dto.CheckInDate.DayNumber);
            var total = price * nights;

            string paymentMethod = dto.PaymentMethod switch
            {
                "CreditCard" => "Credit Card",
                "Debit Card" => "Debit Card",
                "GCash" => "GCash",
                "Bank Transfer" => "Bank Transfer",
                _ => "Cash" // PayAtHotel / Front desk default
            };

            var payment = new Payment
            {
                BookingId = booking.BookingId,
                Amount = total,
                TaxAmount = total * 0.12m,
                ServiceFee = 150m,
                Method = paymentMethod,
                Status = paymentMethod == "Cash" ? "Pending" : "Completed",
                PaymentDate = DateTime.UtcNow
            };
            _context.Payments.Add(payment);
            await _context.SaveChangesAsync();

            // Award loyalty points based on booking spend (10 loyalty points per ₱100 spent)
            try
            {
                var bookingPoints = (int)Math.Floor(total / 10m);
                if (bookingPoints > 0)
                {
                    await _userLoyaltyService.AwardPointsAsync(user.UserId, bookingPoints, $"Public booking #{booking.BookingId}");
                }
            }
            catch
            {
                // Non-blocking for reservation flow
            }

            await _auditLogService.LogActionAsync(user.UserId, user.Email, "Guest", "Public Booking", $"Created reservation #{booking.BookingId} for {created.Room?.RoomType?.Hotel?.HotelName} (Room {created.Room?.RoomNumber})", ip);

            var resp = MapToResponse(created);
            resp.PaymentMethod = payment.Method;
            resp.PaymentStatus = payment.Status;
            resp.PaymentAmount = payment.Amount;
            resp.PaymentDate = payment.PaymentDate;
            resp.AuthToken = GenerateJwtToken(user);
            resp.User = new UserResponseDto
            {
                UserId = user.UserId,
                TenantId = user.TenantId,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                Phone = user.Phone,
                CreatedAt = user.CreatedAt
            };

            return resp;
        }

        public async Task<BookingResponseDto?> CheckInAsync(int bookingId, int? staffUserId, string ip)
        {
            var booking = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .Include(b => b.Payments)
                .FirstOrDefaultAsync(b => b.BookingId == bookingId);

            if (booking == null) return null;

            booking.Status = "CheckedIn";
            booking.ActualCheckInTime = DateTime.UtcNow;

            if (booking.Room != null)
            {
                booking.Room.Status = "Occupied";
            }

            // Update payment status to Completed on check-in
            if (booking.Payments != null && booking.Payments.Any())
            {
                var pendingPayment = booking.Payments
                    .OrderByDescending(p => p.PaymentDate)
                    .FirstOrDefault(p => p.Status == "Pending");
                if (pendingPayment != null)
                {
                    pendingPayment.Status = "Completed";
                }
            }
            else
            {
                // Create payment if none exists
                var stayNights = Math.Max(1, booking.CheckOutDate.DayNumber - booking.CheckInDate.DayNumber);
                var amount = (booking.Room?.RoomType?.PricePerNight ?? 2500) * stayNights;
                _context.Payments.Add(new Payment
                {
                    BookingId = booking.BookingId,
                    Amount = amount,
                    TaxAmount = Math.Round(amount * 0.12m, 2),
                    ServiceFee = 150m,
                    Method = "Cash",
                    Status = "Completed",
                    PaymentDate = DateTime.UtcNow
                });
            }

            await _context.SaveChangesAsync();

            var staff = staffUserId.HasValue ? await _context.Users.FindAsync(staffUserId.Value) : null;
            await _auditLogService.LogActionAsync(staffUserId, staff?.Email ?? "staff@anacom.com", staff?.Role ?? "Partner", "Check-In Guest", $"Checked in guest {booking.User?.FullName} into Room {booking.Room?.RoomNumber} for Booking #{booking.BookingId}", ip);

            return MapToResponse(booking);
        }

        public async Task<BookingResponseDto?> EarlyCheckoutAsync(int bookingId, EarlyCheckoutDto dto, int? staffUserId, string ip)
        {
            var booking = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .FirstOrDefaultAsync(b => b.BookingId == bookingId);

            if (booking == null) return null;

            var checkoutTime = dto.ActualCheckOutTime ?? DateTime.UtcNow;
            booking.Status = "Completed";
            booking.ActualCheckOutTime = checkoutTime;
            var checkoutDate = DateOnly.FromDateTime(checkoutTime);
            if (checkoutDate > booking.CheckInDate)
            {
                booking.CheckOutDate = checkoutDate;
            }
            else
            {
                booking.CheckOutDate = booking.CheckInDate.AddDays(1);
            }

            if (booking.Room != null)
            {
                booking.Room.Status = "Available";
            }

            await _context.SaveChangesAsync();

            var staff = staffUserId.HasValue ? await _context.Users.FindAsync(staffUserId.Value) : null;
            await _auditLogService.LogActionAsync(staffUserId, staff?.Email ?? "staff@anacom.com", staff?.Role ?? "Partner", "Early Checkout", $"Processed early checkout for guest {booking.User?.FullName} from Room {booking.Room?.RoomNumber}. Room returned to Available.", ip);

            return MapToResponse(booking);
        }

        public async Task<BookingResponseDto?> ExtendStayAsync(int bookingId, ExtendStayDto dto, int? staffUserId, string ip)
        {
            var booking = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .FirstOrDefaultAsync(b => b.BookingId == bookingId);

            if (booking == null) return null;

            if (dto.NewCheckOutDate <= booking.CheckOutDate)
                throw new ArgumentException($"New checkout date ({dto.NewCheckOutDate:yyyy-MM-dd}) must be after the current checkout date ({booking.CheckOutDate:yyyy-MM-dd}).");

            // Check if room is available for additional dates
            bool isAvailable = await IsRoomAvailableAsync(booking.RoomId, booking.CheckOutDate, dto.NewCheckOutDate, booking.BookingId);
            if (!isAvailable)
            {
                var conflicting = await _context.Bookings
                    .Where(b => b.RoomId == booking.RoomId && b.BookingId != booking.BookingId && b.Status != "Cancelled")
                    .Where(b => b.CheckInDate < dto.NewCheckOutDate && b.CheckOutDate > booking.CheckOutDate)
                    .FirstOrDefaultAsync();

                var conflictMsg = conflicting != null
                    ? $"Room {booking.Room?.RoomNumber} is already reserved by another booking (#{conflicting.BookingId} from {conflicting.CheckInDate:MMM dd} to {conflicting.CheckOutDate:MMM dd})."
                    : $"Room {booking.Room?.RoomNumber} is not available for stay extension.";

                throw new ArgumentException(conflictMsg);
            }

            var oldDate = booking.CheckOutDate;
            booking.CheckOutDate = dto.NewCheckOutDate;

            await _context.SaveChangesAsync();

            var staff = staffUserId.HasValue ? await _context.Users.FindAsync(staffUserId.Value) : null;
            await _auditLogService.LogActionAsync(staffUserId, staff?.Email ?? "staff@anacom.com", staff?.Role ?? "Partner", "Extend Stay", $"Extended stay for guest {booking.User?.FullName} in Room {booking.Room?.RoomNumber} from {oldDate:yyyy-MM-dd} to {dto.NewCheckOutDate:yyyy-MM-dd}", ip);

            return MapToResponse(booking);
        }

        public async Task<BookingResponseDto?> UpdateAsync(int id, UpdateBookingDto dto)
        {
            if (dto.CheckOutDate <= dto.CheckInDate)
                throw new ArgumentException("CheckOutDate must be after CheckInDate.");

            var booking = await _context.Bookings.FindAsync(id);
            if (booking == null) return null;

            booking.CheckInDate = dto.CheckInDate;
            booking.CheckOutDate = dto.CheckOutDate;
            booking.Adults = dto.Adults;
            booking.Children = dto.Children;
            booking.Status = dto.Status;
            if (dto.ActualCheckInTime.HasValue) booking.ActualCheckInTime = dto.ActualCheckInTime;
            if (dto.ActualCheckOutTime.HasValue) booking.ActualCheckOutTime = dto.ActualCheckOutTime;

            await _context.SaveChangesAsync();

            var updated = await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                        .ThenInclude(rt => rt.Hotel)
                .FirstAsync(b => b.BookingId == id);

            return MapToResponse(updated);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var booking = await _context.Bookings.FindAsync(id);
            if (booking == null) return false;

            _context.Bookings.Remove(booking);
            await _context.SaveChangesAsync();

            return true;
        }

        private string GenerateJwtToken(User user)
        {
            var key = _configuration["Jwt:SecretKey"] ?? "AnaCom_SuperSecure_JwtSecret_Key_2026_!@#$%^&*()_Davao";
            var issuer = _configuration["Jwt:Issuer"] ?? "AnaCom";
            var audience = _configuration["Jwt:Audience"] ?? "AnaCom";
            var expirationMinutes = int.Parse(_configuration["Jwt:ExpirationMinutes"] ?? "480");

            var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
            var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, user.Email),
                new Claim(ClaimTypes.Name, user.FullName),
                new Claim(ClaimTypes.Role, user.Role),
                new Claim("tenantId", user.TenantId.ToString()),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(expirationMinutes),
                signingCredentials: credentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }

        private static BookingResponseDto MapToResponse(Booking booking)
        {
            var lastPayment = booking.Payments?.OrderByDescending(p => p.PaymentDate).FirstOrDefault();
            return new BookingResponseDto
            {
                BookingId = booking.BookingId,
                UserId = booking.UserId,
                RoomId = booking.RoomId,
                CheckInDate = booking.CheckInDate,
                CheckOutDate = booking.CheckOutDate,
                Adults = booking.Adults,
                Children = booking.Children,
                Status = booking.Status,
                BookingDate = booking.BookingDate,
                ActualCheckInTime = booking.ActualCheckInTime,
                ActualCheckOutTime = booking.ActualCheckOutTime,
                HotelName = booking.Room?.RoomType?.Hotel?.HotelName,
                HotelId = booking.Room?.RoomType?.Hotel?.HotelId,
                RoomNumber = booking.Room?.RoomNumber,
                FloorNumber = booking.Room?.FloorNumber,
                RoomTypeName = booking.Room?.RoomType?.TypeName,
                Capacity = booking.Room?.RoomType?.Capacity,
                PricePerNight = booking.Room?.RoomType?.PricePerNight,
                GuestName = booking.User?.FullName,
                GuestEmail = booking.User?.Email,
                GuestPhone = booking.User?.Phone,
                PaymentMethod = lastPayment?.Method,
                PaymentStatus = lastPayment?.Status,
                PaymentAmount = lastPayment?.Amount,
                PaymentDate = lastPayment?.PaymentDate
            };
        }
    }
}
