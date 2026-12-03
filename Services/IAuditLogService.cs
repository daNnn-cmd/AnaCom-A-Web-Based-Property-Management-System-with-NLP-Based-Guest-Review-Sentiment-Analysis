using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IAuditLogService
    {
        Task<IEnumerable<AuditLogResponseDto>> GetAllAsync();
        Task<AuditLogResponseDto?> GetByIdAsync(int id);
        Task<AuditLogResponseDto> CreateAsync(CreateAuditLogDto dto);
        Task RecordLoginAsync(int userId, string username, string role, string? ipAddress);
        Task RecordLogoutAsync(int userId, string? ipAddress);
        Task LogActionAsync(int? userId, string? username, string? role, string action, string details, string? ipAddress = null, string status = "Success");
    }
}

