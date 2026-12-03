using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class AuditLogService : IAuditLogService
    {
        private readonly ApplicationDbContext _context;

        private static readonly TimeZoneInfo PhilippineTimeZone = 
            TimeZoneInfo.FindSystemTimeZoneById(OperatingSystem.IsWindows() ? "Singapore Standard Time" : "Asia/Manila");

        private static DateTime PhilippineNow => 
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, PhilippineTimeZone);

        public AuditLogService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<AuditLogResponseDto>> GetAllAsync()
        {
            var logs = await _context.AuditLogs
                .Include(a => a.User)
                .OrderByDescending(a => a.LogDate)
                .ToListAsync();

            return logs.Select(MapToResponse);
        }

        public async Task<AuditLogResponseDto?> GetByIdAsync(int id)
        {
            var log = await _context.AuditLogs.Include(a => a.User).FirstOrDefaultAsync(a => a.LogId == id);
            return log == null ? null : MapToResponse(log);
        }

        public async Task<AuditLogResponseDto> CreateAsync(CreateAuditLogDto dto)
        {
            var now = PhilippineNow;
            var log = new AuditLog
            {
                UserId = dto.UserId,
                Username = dto.Username,
                Role = dto.Role,
                Action = dto.Action,
                Details = dto.Details,
                Ipaddress = dto.IPAddress ?? "127.0.0.1",
                Status = dto.Status ?? "Success",
                LogDate = now,
                LoginTime = dto.LoginTime,
                LogoutTime = dto.LogoutTime
            };

            _context.AuditLogs.Add(log);
            await _context.SaveChangesAsync();

            return MapToResponse(log);
        }

        public async Task RecordLoginAsync(int userId, string username, string role, string? ipAddress)
        {
            var now = PhilippineNow;
            var log = new AuditLog
            {
                UserId = userId,
                Username = username,
                Role = role,
                Action = "User Login",
                Details = $"User logged into the platform ({role})",
                Ipaddress = ipAddress ?? "127.0.0.1",
                Status = "Success",
                LogDate = now,
                LoginTime = now,
                LogoutTime = null
            };

            _context.AuditLogs.Add(log);
            await _context.SaveChangesAsync();
        }

        public async Task RecordLogoutAsync(int userId, string? ipAddress)
        {
            var now = PhilippineNow;

            // Find the most recent open login session for this user and record LogoutTime
            var lastLogin = await _context.AuditLogs
                .Where(a => a.UserId == userId && a.Action == "User Login" && a.LogoutTime == null)
                .OrderByDescending(a => a.LogDate)
                .FirstOrDefaultAsync();

            if (lastLogin != null)
            {
                lastLogin.LogoutTime = now;
            }

            var user = await _context.Users.FindAsync(userId);
            var logoutLog = new AuditLog
            {
                UserId = userId,
                Username = user?.Email ?? lastLogin?.Username ?? "Unknown",
                Role = user?.Role ?? lastLogin?.Role ?? "Unknown",
                Action = "User Logout",
                Details = "User signed out of the platform",
                Ipaddress = ipAddress ?? lastLogin?.Ipaddress ?? "127.0.0.1",
                Status = "Success",
                LogDate = now,
                LoginTime = lastLogin?.LoginTime,
                LogoutTime = now
            };

            _context.AuditLogs.Add(logoutLog);
            await _context.SaveChangesAsync();
        }

        public async Task LogActionAsync(int? userId, string? username, string? role, string action, string details, string? ipAddress = null, string status = "Success")
        {
            var now = PhilippineNow;
            var log = new AuditLog
            {
                UserId = userId,
                Username = username,
                Role = role,
                Action = action,
                Details = details,
                Ipaddress = ipAddress ?? "127.0.0.1",
                Status = status,
                LogDate = now
            };

            _context.AuditLogs.Add(log);
            await _context.SaveChangesAsync();
        }

        private static AuditLogResponseDto MapToResponse(AuditLog log) => new()
        {
            LogId = log.LogId,
            UserId = log.UserId,
            Username = log.Username ?? log.User?.Email ?? "Unknown",
            FullName = log.User?.FullName,
            Role = log.Role ?? log.User?.Role ?? "Unknown",
            Action = log.Action,
            Details = log.Details ?? log.Action,
            IPAddress = log.Ipaddress,
            Status = log.Status ?? "Success",
            LogDate = DateTime.SpecifyKind(log.LogDate, DateTimeKind.Utc),
            LoginTime = log.LoginTime.HasValue ? DateTime.SpecifyKind(log.LoginTime.Value, DateTimeKind.Utc) : null,
            LogoutTime = log.LogoutTime.HasValue ? DateTime.SpecifyKind(log.LogoutTime.Value, DateTimeKind.Utc) : null
        };
    }
}

