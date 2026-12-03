using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class ComplaintService : IComplaintService
    {
        private readonly ApplicationDbContext _context;
        private readonly IBertNlpService _bertNlpService;
        private readonly ILogger<ComplaintService> _logger;
        private readonly IConfiguration _configuration;

        private static readonly TimeZoneInfo PhilippineTimeZone = 
            TimeZoneInfo.FindSystemTimeZoneById(OperatingSystem.IsWindows() ? "Singapore Standard Time" : "Asia/Manila");

        public static DateTime PhilippineNow => 
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, PhilippineTimeZone);

        public ComplaintService(
            ApplicationDbContext context,
            IBertNlpService bertNlpService,
            ILogger<ComplaintService> logger,
            IConfiguration configuration)
        {
            _context = context;
            _bertNlpService = bertNlpService;
            _logger = logger;
            _configuration = configuration;
        }

        public async Task<IEnumerable<ComplaintResponseDto>> GetAllAsync(string? status = null, string? urgency = null)
        {
            var query = _context.Complaints
                .Include(c => c.Hotel)
                .Include(c => c.Room)
                .Include(c => c.User)
                .Include(c => c.ComplaintSentimentAnalyses)
                .Include(c => c.ComplaintCategoryAssignments)
                    .ThenInclude(cca => cca.Category)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status))
                query = query.Where(c => c.Status.ToLower() == status.ToLower());

            if (!string.IsNullOrWhiteSpace(urgency))
                query = query.Where(c => c.Urgency.ToLower() == urgency.ToLower());

            var complaints = await query
                .OrderByDescending(c => c.ComplaintDate)
                .ToListAsync();

            return complaints.Select(MapToResponse);
        }

        public async Task<IEnumerable<ComplaintResponseDto>> GetByHotelIdAsync(int hotelId)
        {
            var complaints = await _context.Complaints
                .Include(c => c.Hotel)
                .Include(c => c.Room)
                .Include(c => c.User)
                .Include(c => c.ComplaintSentimentAnalyses)
                .Include(c => c.ComplaintCategoryAssignments)
                    .ThenInclude(cca => cca.Category)
                .Where(c => c.HotelId == hotelId)
                .OrderByDescending(c => c.ComplaintDate)
                .ToListAsync();

            return complaints.Select(MapToResponse);
        }

        public async Task<IEnumerable<ComplaintResponseDto>> GetByUserIdAsync(int userId)
        {
            var complaints = await _context.Complaints
                .Include(c => c.Hotel)
                .Include(c => c.Room)
                .Include(c => c.User)
                .Include(c => c.ComplaintSentimentAnalyses)
                .Include(c => c.ComplaintCategoryAssignments)
                    .ThenInclude(cca => cca.Category)
                .Where(c => c.UserId == userId)
                .OrderByDescending(c => c.ComplaintDate)
                .ToListAsync();

            return complaints.Select(MapToResponse);
        }

        public async Task<ComplaintResponseDto?> GetByIdAsync(int id)
        {
            var c = await _context.Complaints
                .Include(x => x.Hotel)
                .Include(x => x.Room)
                .Include(x => x.User)
                .Include(x => x.ComplaintSentimentAnalyses)
                .Include(x => x.ComplaintCategoryAssignments)
                    .ThenInclude(cca => cca.Category)
                .FirstOrDefaultAsync(x => x.ComplaintId == id);

            return c == null ? null : MapToResponse(c);
        }

        public async Task<ComplaintResponseDto> CreateAsync(CreateComplaintDto dto)
        {
            // 1. Resolve and validate Booking details:
            // A guest can only submit feedback during an active stay (start to end date, status CheckedIn/Confirmed, NOT completed).
            Booking? booking = null;
            if (dto.BookingId > 0)
            {
                booking = await _context.Bookings
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .Include(b => b.User)
                    .FirstOrDefaultAsync(b => b.BookingId == dto.BookingId);

                if (booking == null)
                {
                    throw new InvalidOperationException($"Booking reference #{dto.BookingId} was not found.");
                }
            }
            else if (dto.UserId > 0)
            {
                var today = DateOnly.FromDateTime(PhilippineNow);
                booking = await _context.Bookings
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .Include(b => b.User)
                    .Where(b => b.UserId == dto.UserId &&
                                (dto.HotelId <= 0 || b.Room.RoomType.HotelId == dto.HotelId) &&
                                (b.Status == "CheckedIn" || b.Status == "Confirmed") &&
                                b.CheckInDate <= today &&
                                b.CheckOutDate >= today)
                    .OrderByDescending(b => b.CheckInDate)
                    .FirstOrDefaultAsync();
            }

            if (booking == null)
            {
                throw new InvalidOperationException("You can only submit in-stay feedback when you have an active booking between your check-in and check-out dates.");
            }

            var currentPhilippineDate = DateOnly.FromDateTime(PhilippineNow);
            var bookingStatus = (booking.Status ?? "").ToLowerInvariant();

            if (bookingStatus == "completed" || bookingStatus == "cancelled")
            {
                throw new InvalidOperationException($"In-stay feedback cannot be submitted because this reservation is already {booking.Status}. Feedback is only allowed during an active stay.");
            }

            if (bookingStatus != "checkedin" && bookingStatus != "confirmed")
            {
                throw new InvalidOperationException($"Only in-house guests with an active stay can submit in-stay feedback (current status: {booking.Status}).");
            }

            if (currentPhilippineDate < booking.CheckInDate || currentPhilippineDate > booking.CheckOutDate)
            {
                throw new InvalidOperationException($"In-stay feedback can only be submitted between your check-in ({booking.CheckInDate:yyyy-MM-dd}) and check-out ({booking.CheckOutDate:yyyy-MM-dd}) dates.");
            }

            dto.BookingId = booking.BookingId;
            dto.UserId = booking.UserId;
            if (booking.RoomId > 0)
            {
                dto.RoomId = booking.RoomId;
            }
            if (booking.Room?.RoomType?.HotelId > 0)
            {
                dto.HotelId = booking.Room.RoomType.HotelId;
            }

            // 2. Validate RoomId foreign key to avoid SQL FK constraint violation
            if (dto.RoomId.HasValue)
            {
                bool roomExists = await _context.Rooms.AnyAsync(r => r.RoomId == dto.RoomId.Value);
                if (!roomExists)
                {
                    // If RoomId was supplied as a room number string (e.g. 6010)
                    var roomByNum = await _context.Rooms
                        .Include(r => r.RoomType)
                        .FirstOrDefaultAsync(r => r.RoomNumber == dto.RoomId.Value.ToString() && (dto.HotelId <= 0 || r.RoomType.HotelId == dto.HotelId));

                    if (roomByNum != null)
                    {
                        dto.RoomId = roomByNum.RoomId;
                        if (dto.HotelId <= 0 && roomByNum.RoomType?.HotelId > 0)
                        {
                            dto.HotelId = roomByNum.RoomType.HotelId;
                        }
                    }
                    else
                    {
                        // Safely set null so FK constraint does not fail
                        dto.RoomId = null;
                    }
                }
            }

            // 3. Ensure valid HotelId
            if (dto.HotelId <= 0 || !await _context.Hotels.AnyAsync(h => h.HotelId == dto.HotelId))
            {
                var firstHotel = await _context.Hotels.FirstOrDefaultAsync();
                dto.HotelId = firstHotel?.HotelId ?? 1;
            }

            // 4. Ensure valid UserId
            if (dto.UserId <= 0 || !await _context.Users.AnyAsync(u => u.UserId == dto.UserId))
            {
                var fallbackUser = await _context.Users.FirstOrDefaultAsync(u => u.Role == "Guest") ?? await _context.Users.FirstAsync();
                dto.UserId = fallbackUser.UserId;
            }

            // 5. Ensure valid BookingId
            if (dto.BookingId <= 0 || !await _context.Bookings.AnyAsync(b => b.BookingId == dto.BookingId))
            {
                var fallbackBooking = await _context.Bookings.FirstOrDefaultAsync(b => b.UserId == dto.UserId) 
                    ?? await _context.Bookings.FirstAsync();
                dto.BookingId = fallbackBooking.BookingId;
            }

            // Step 1: Execute Multilingual Translation + BERT NLP Analysis
            var nlp = await _bertNlpService.AnalyzeTextAsync(dto.Description, "Complaint", dto.Language ?? "auto");

            // Step 2: Determine Category and Urgency
            string category = !string.IsNullOrWhiteSpace(dto.Category) && dto.Category != "General"
                ? dto.Category
                : nlp.Categorization.Category;

            string urgency = !string.IsNullOrWhiteSpace(dto.Urgency)
                ? dto.Urgency
                : (nlp.Sentiment.Sentiment == "Negative" && nlp.Sentiment.ConfidenceScore > 0.8 ? "High" : "Medium");

            var c = new Complaint
            {
                BookingId = dto.BookingId,
                UserId = dto.UserId,
                HotelId = dto.HotelId,
                RoomId = dto.RoomId,
                Category = category,
                Description = !string.IsNullOrWhiteSpace(nlp.CleanedText) ? nlp.CleanedText : dto.Description, // Objective 1.3.2.1: Sanitized text with offensive words removed
                Urgency = urgency,
                PhotoPath = dto.PhotoPath,
                Status = "Submitted",
                ComplaintDate = PhilippineNow
            };

            _context.Complaints.Add(c);
            await _context.SaveChangesAsync();

            // Step 3: Record Sentiment Analysis to Database
            var sentiment = new ComplaintSentimentAnalysis
            {
                ComplaintId = c.ComplaintId,
                Sentiment = nlp.Sentiment.Sentiment,
                ConfidenceScore = (decimal)nlp.Sentiment.ConfidenceScore,
                ProcessedDate = PhilippineNow
            };
            _context.ComplaintSentimentAnalyses.Add(sentiment);

            // Step 4: Record Multi-label Category Assignments to Database (Objective 1.3.2.2)
            try
            {
                var assignedCats = nlp.Categorization.Categories.ToList();
                if (!string.IsNullOrWhiteSpace(category) && !assignedCats.Contains(category, StringComparer.OrdinalIgnoreCase))
                {
                    assignedCats.Insert(0, category);
                }

                foreach (var catName in assignedCats)
                {
                    var catEntity = await _context.ComplaintCategories
                        .FirstOrDefaultAsync(x => x.CategoryName == catName);

                    if (catEntity == null)
                    {
                        catEntity = new ComplaintCategory
                        {
                            CategoryName = catName,
                            Description = "BERT Categorized Operational Concern"
                        };
                        _context.ComplaintCategories.Add(catEntity);
                        await _context.SaveChangesAsync();
                    }

                    bool alreadyAssigned = await _context.ComplaintCategoryAssignments
                        .AnyAsync(cca => cca.ComplaintId == c.ComplaintId && cca.CategoryId == catEntity.CategoryId);

                    if (!alreadyAssigned)
                    {
                        _context.ComplaintCategoryAssignments.Add(new ComplaintCategoryAssignment
                        {
                            ComplaintId = c.ComplaintId,
                            CategoryId = catEntity.CategoryId,
                            AssignedDate = PhilippineNow
                        });
                    }
                }

                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not persist ComplaintCategoryAssignments");
            }

            var response = MapToResponse(c);
            response.TranslatedDescription = nlp.Translated ? nlp.TranslatedText : null;
            response.DetectedLanguage = nlp.DetectedLanguage;
            response.Sentiment = nlp.Sentiment.Sentiment;
            response.SentimentConfidence = nlp.Sentiment.ConfidenceScore;

            // Step 5: Auto-Notification — notify hotel admins/managers/staff
            try
            {
                var hotel = await _context.Hotels.FirstOrDefaultAsync(h => h.HotelId == dto.HotelId);
                var tenantId = hotel?.TenantId ?? 1;

                var recipients = await _context.Users
                    .Where(u => u.TenantId == tenantId && (u.Role == "Admin" || u.Role == "Partner" || u.Role == "Manager" || u.Role == "Staff"))
                    .Select(u => u.UserId)
                    .ToListAsync();

                foreach (var recipientId in recipients)
                {
                    _context.Notifications.Add(new Notification
                    {
                        RecipientUserId = recipientId,
                        ComplaintId = c.ComplaintId,
                        NotificationType = "New Feedback",
                        Message = $"New {urgency} urgency feedback (#{c.ComplaintId}) — {category}: {c.Description.Substring(0, Math.Min(c.Description.Length, 100))}",
                        IsRead = false,
                        CreatedAt = PhilippineNow
                    });
                }
                await _context.SaveChangesAsync();
                _logger.LogInformation("Sent notifications to {Count} staff for complaint #{Id}", recipients.Count, c.ComplaintId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not send notifications for complaint #{Id}", c.ComplaintId);
            }

            // Step 6: Threshold Alert — check for recurring issues
            try
            {
                var threshold = int.Parse(_configuration["AlertThresholds:RecurringComplaintThreshold"] ?? "3");
                var windowDays = int.Parse(_configuration["AlertThresholds:WindowDays"] ?? "7");
                var since = DateTime.UtcNow.AddDays(-windowDays);

                var categoryCount = await _context.Complaints
                    .Where(x => x.HotelId == dto.HotelId && x.Category == category && x.ComplaintDate >= since)
                    .CountAsync();

                if (categoryCount >= threshold)
                {
                    var hotel = await _context.Hotels.FirstOrDefaultAsync(h => h.HotelId == dto.HotelId);
                    var tenantId = hotel?.TenantId ?? 1;

                    var admins = await _context.Users
                        .Where(u => u.TenantId == tenantId && (u.Role == "Admin" || u.Role == "Partner" || u.Role == "Manager"))
                        .Select(u => u.UserId)
                        .ToListAsync();

                    foreach (var adminId in admins)
                    {
                        // Avoid duplicate alerts within the same day
                        var existingAlert = await _context.Notifications
                            .AnyAsync(n => n.RecipientUserId == adminId
                                && n.NotificationType == "Recurring Issue Alert"
                                && n.Message.Contains(category)
                                && n.CreatedAt >= DateTime.UtcNow.Date);

                        if (!existingAlert)
                        {
                            _context.Notifications.Add(new Notification
                            {
                                RecipientUserId = adminId,
                                NotificationType = "Recurring Issue Alert",
                                Message = $"⚠️ Recurring issue detected: {categoryCount} '{category}' complaints in the last {windowDays} days for {hotel?.HotelName ?? "Hotel"}. Immediate attention recommended.",
                                IsRead = false,
                                CreatedAt = PhilippineNow
                            });
                        }
                    }
                    await _context.SaveChangesAsync();
                    _logger.LogWarning("Threshold alert: {Count} '{Category}' feedback in {Days} days for hotel {HotelId}", categoryCount, category, windowDays, dto.HotelId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not check feedback thresholds");
            }

            return response;
        }

        public async Task<bool> UpdateStatusAsync(int id, UpdateComplaintStatusDto dto)
        {
            var c = await _context.Complaints.FindAsync(id);
            if (c == null) return false;

            string normalizedStatus = dto.Status;
            if (normalizedStatus.Equals("in-progress", StringComparison.OrdinalIgnoreCase) || normalizedStatus.Equals("in progress", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "In Progress";
            }
            else if (normalizedStatus.Equals("resolved", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "Resolved";
            }
            else if (normalizedStatus.Equals("acknowledged", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "Acknowledged";
            }
            else if (normalizedStatus.Equals("closed", StringComparison.OrdinalIgnoreCase))
            {
                normalizedStatus = "Closed";
            }
            else
            {
                normalizedStatus = "Submitted";
            }

            c.Status = normalizedStatus;
            if (normalizedStatus.Equals("Resolved", StringComparison.OrdinalIgnoreCase))
            {
                c.ResolvedDate = PhilippineNow;
            }

            // Sync any existing notifications for this complaint
            var notifs = await _context.Notifications.Where(n => n.ComplaintId == id).ToListAsync();
            foreach (var notif in notifs)
            {
                if (normalizedStatus.Equals("Resolved", StringComparison.OrdinalIgnoreCase))
                {
                    notif.NotificationType = "Feedback Resolved";
                    notif.IsRead = true;
                }
                else if (normalizedStatus.Equals("In Progress", StringComparison.OrdinalIgnoreCase) || normalizedStatus.Equals("Acknowledged", StringComparison.OrdinalIgnoreCase))
                {
                    notif.NotificationType = "Feedback In Progress";
                }
            }

            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var c = await _context.Complaints.FindAsync(id);
            if (c == null) return false;

            _context.Complaints.Remove(c);
            await _context.SaveChangesAsync();
            return true;
        }

        private static ComplaintResponseDto MapToResponse(Complaint c)
        {
            var sent = c.ComplaintSentimentAnalyses?.OrderByDescending(s => s.ProcessedDate).FirstOrDefault();
            var categories = c.ComplaintCategoryAssignments?
                .Select(cca => cca.Category?.CategoryName)
                .Where(x => !string.IsNullOrEmpty(x))
                .Select(x => x!)
                .Distinct()
                .ToList() ?? new List<string>();

            if (categories.Count == 0 && !string.IsNullOrWhiteSpace(c.Category))
            {
                categories.Add(c.Category);
            }

            return new ComplaintResponseDto
            {
                ComplaintId = c.ComplaintId,
                BookingId = c.BookingId,
                UserId = c.UserId,
                HotelId = c.HotelId,
                HotelName = c.Hotel?.HotelName ?? string.Empty,
                RoomId = c.RoomId,
                RoomNumber = c.Room?.RoomNumber ?? (c.RoomId.HasValue ? c.RoomId.Value.ToString() : string.Empty),
                GuestName = c.User?.FullName ?? (c.User != null ? c.User.Email : string.Empty),
                Category = c.Category,
                Categories = categories,
                Description = c.Description,
                Urgency = c.Urgency,
                PhotoPath = c.PhotoPath,
                Status = c.Status,
                Sentiment = sent?.Sentiment,
                SentimentConfidence = sent != null ? (double)sent.ConfidenceScore : null,
                ComplaintDate = c.ComplaintDate,
                ResolvedDate = c.ResolvedDate
            };
        }
    }

    public class NotificationService : INotificationService
    {
        private readonly ApplicationDbContext _context;
        public NotificationService(ApplicationDbContext context) => _context = context;

        public async Task<IEnumerable<NotificationResponseDto>> GetByUserIdAsync(int userId)
        {
            return await _context.Notifications
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.Hotel)
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.Room)
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.User)
                .Where(n => n.RecipientUserId == userId)
                .OrderByDescending(n => n.CreatedAt)
                .Select(n => new NotificationResponseDto
                {
                    NotificationId = n.NotificationId,
                    RecipientUserId = n.RecipientUserId,
                    ComplaintId = n.ComplaintId,
                    NotificationType = (n.Complaint != null && (n.Complaint.Status == "Resolved" || n.Complaint.Status == "Closed"))
                        ? "Feedback Resolved"
                        : ((n.Complaint != null && (n.Complaint.Status == "In Progress" || n.Complaint.Status == "Acknowledged"))
                            ? "Feedback In Progress"
                            : (n.NotificationType ?? "New Feedback").Replace("New Complaint", "New Feedback").Replace("Complaint", "Feedback")),
                    Message = (n.Message ?? "").Replace("urgency complaint", "urgency feedback").Replace("complaint", "feedback").Replace("Complaint", "Feedback"),
                    IsRead = n.IsRead,
                    CreatedAt = n.CreatedAt,
                    HotelId = n.Complaint != null ? n.Complaint.HotelId : null,
                    HotelName = n.Complaint != null && n.Complaint.Hotel != null ? n.Complaint.Hotel.HotelName : null,
                    RoomNumber = n.Complaint != null && n.Complaint.Room != null ? n.Complaint.Room.RoomNumber : (n.Complaint != null && n.Complaint.RoomId.HasValue ? n.Complaint.RoomId.ToString() : null),
                    Category = n.Complaint != null ? n.Complaint.Category : null,
                    Urgency = n.Complaint != null ? n.Complaint.Urgency : null,
                    Status = n.Complaint != null ? n.Complaint.Status : null,
                    GuestName = n.Complaint != null && n.Complaint.User != null ? n.Complaint.User.FullName : null
                }).ToListAsync();
        }

        public async Task<IEnumerable<NotificationResponseDto>> GetByHotelIdAsync(int hotelId, int? userId = null)
        {
            var hotel = await _context.Hotels.FirstOrDefaultAsync(h => h.HotelId == hotelId);
            var tenantId = hotel?.TenantId;

            // 1. Fetch DB notifications matching hotel or recipient tenant/user
            var list = await _context.Notifications
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.Hotel)
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.Room)
                .Include(n => n.Complaint)
                    .ThenInclude(c => c!.User)
                .Where(n =>
                    (n.Complaint != null && n.Complaint.HotelId == hotelId) ||
                    (tenantId != null && n.RecipientUser.TenantId == tenantId.Value) ||
                    (userId.HasValue && n.RecipientUserId == userId.Value))
                .OrderByDescending(n => n.CreatedAt)
                .Select(n => new NotificationResponseDto
                {
                    NotificationId = n.NotificationId,
                    RecipientUserId = n.RecipientUserId,
                    ComplaintId = n.ComplaintId,
                    NotificationType = (n.Complaint != null && (n.Complaint.Status == "Resolved" || n.Complaint.Status == "Closed"))
                        ? "Feedback Resolved"
                        : ((n.Complaint != null && (n.Complaint.Status == "In Progress" || n.Complaint.Status == "Acknowledged"))
                            ? "Feedback In Progress"
                            : (n.NotificationType ?? "New Feedback").Replace("New Complaint", "New Feedback").Replace("Complaint", "Feedback")),
                    Message = (n.Message ?? "").Replace("urgency complaint", "urgency feedback").Replace("complaint", "feedback").Replace("Complaint", "Feedback"),
                    IsRead = n.IsRead,
                    CreatedAt = n.CreatedAt,
                    HotelId = n.Complaint != null ? n.Complaint.HotelId : hotelId,
                    HotelName = n.Complaint != null && n.Complaint.Hotel != null ? n.Complaint.Hotel.HotelName : (hotel != null ? hotel.HotelName : null),
                    RoomNumber = n.Complaint != null && n.Complaint.Room != null ? n.Complaint.Room.RoomNumber : (n.Complaint != null && n.Complaint.RoomId.HasValue ? n.Complaint.RoomId.ToString() : null),
                    Category = n.Complaint != null ? n.Complaint.Category : null,
                    Urgency = n.Complaint != null ? n.Complaint.Urgency : null,
                    Status = n.Complaint != null ? n.Complaint.Status : null,
                    GuestName = n.Complaint != null && n.Complaint.User != null ? n.Complaint.User.FullName : null
                }).ToListAsync();

            // 2. Also include any complaints for this hotel that have no notification row
            var existingComplaintIds = list.Where(n => n.ComplaintId.HasValue).Select(n => n.ComplaintId!.Value).ToHashSet();
            var unnotifiedComplaints = await _context.Complaints
                .Include(c => c.Hotel)
                .Include(c => c.Room)
                .Include(c => c.User)
                .Where(c => c.HotelId == hotelId && !existingComplaintIds.Contains(c.ComplaintId))
                .ToListAsync();

            if (unnotifiedComplaints.Any())
            {
                foreach (var c in unnotifiedComplaints)
                {
                    list.Add(new NotificationResponseDto
                    {
                        NotificationId = 100000 + c.ComplaintId,
                        RecipientUserId = userId ?? 0,
                        ComplaintId = c.ComplaintId,
                        NotificationType = (c.Status == "Resolved" || c.Status == "Closed")
                            ? "Feedback Resolved"
                            : ((c.Status == "In Progress" || c.Status == "Acknowledged") ? "Feedback In Progress" : "New Feedback"),
                        Message = $"Guest Feedback (#{c.ComplaintId}) — {c.Category}: {(c.Description.Length > 100 ? c.Description.Substring(0, 100) + "..." : c.Description)}",
                        IsRead = c.Status == "Resolved" || c.Status == "Closed",
                        CreatedAt = c.ComplaintDate,
                        HotelId = c.HotelId,
                        HotelName = c.Hotel?.HotelName ?? hotel?.HotelName,
                        RoomNumber = c.Room?.RoomNumber ?? (c.RoomId.HasValue ? c.RoomId.ToString() : null),
                        Category = c.Category,
                        Urgency = c.Urgency,
                        Status = c.Status,
                        GuestName = c.User?.FullName
                    });
                }
            }

            return list.OrderByDescending(n => n.CreatedAt).ToList();
        }

        public async Task<bool> MarkAsReadAsync(int id)
        {
            var n = await _context.Notifications.FindAsync(id);
            if (n == null) return false;
            n.IsRead = true;
            n.ReadAt = ComplaintService.PhilippineNow;
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> MarkAllAsReadByHotelAsync(int hotelId, int? userId = null)
        {
            var hotel = await _context.Hotels.FirstOrDefaultAsync(h => h.HotelId == hotelId);
            var tenantId = hotel?.TenantId;

            var notifs = await _context.Notifications
                .Include(n => n.Complaint)
                .Include(n => n.RecipientUser)
                .Where(n => !n.IsRead && (
                    (n.Complaint != null && n.Complaint.HotelId == hotelId) ||
                    (tenantId != null && n.RecipientUser.TenantId == tenantId.Value) ||
                    (userId.HasValue && n.RecipientUserId == userId.Value)
                ))
                .ToListAsync();

            foreach (var n in notifs)
            {
                n.IsRead = true;
                n.ReadAt = ComplaintService.PhilippineNow;
            }

            await _context.SaveChangesAsync();
            return true;
        }
    }
}
