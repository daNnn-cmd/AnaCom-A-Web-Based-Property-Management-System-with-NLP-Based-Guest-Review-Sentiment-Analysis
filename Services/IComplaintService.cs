using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IComplaintService
    {
        Task<IEnumerable<ComplaintResponseDto>> GetAllAsync(string? status = null, string? urgency = null);
        Task<IEnumerable<ComplaintResponseDto>> GetByHotelIdAsync(int hotelId);
        Task<IEnumerable<ComplaintResponseDto>> GetByUserIdAsync(int userId);
        Task<ComplaintResponseDto?> GetByIdAsync(int id);
        Task<ComplaintResponseDto> CreateAsync(CreateComplaintDto dto);
        Task<bool> UpdateStatusAsync(int id, UpdateComplaintStatusDto dto);
        Task<bool> DeleteAsync(int id);
    }

    public interface INotificationService
    {
        Task<IEnumerable<NotificationResponseDto>> GetByUserIdAsync(int userId);
        Task<IEnumerable<NotificationResponseDto>> GetByHotelIdAsync(int hotelId, int? userId = null);
        Task<bool> MarkAsReadAsync(int id);
        Task<bool> MarkAllAsReadByHotelAsync(int hotelId, int? userId = null);
    }
}
