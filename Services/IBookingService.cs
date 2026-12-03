using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IBookingService
    {
        Task<IEnumerable<BookingResponseDto>> GetAllAsync();
        Task<BookingResponseDto?> GetByIdAsync(int id);
        Task<IEnumerable<BookingResponseDto>> GetByUserIdAsync(int userId);
        Task<IEnumerable<BookingResponseDto>> GetByHotelIdAsync(int hotelId);
        Task<BookingResponseDto> CreateAsync(CreateBookingDto dto);
        Task<BookingResponseDto> CreatePublicBookingAsync(PublicBookingDto dto, string ip);
        Task<BookingResponseDto?> UpdateAsync(int id, UpdateBookingDto dto);
        Task<BookingResponseDto?> CheckInAsync(int bookingId, int? staffUserId, string ip);
        Task<BookingResponseDto?> EarlyCheckoutAsync(int bookingId, EarlyCheckoutDto dto, int? staffUserId, string ip);
        Task<BookingResponseDto?> ExtendStayAsync(int bookingId, ExtendStayDto dto, int? staffUserId, string ip);
        Task<bool> IsRoomAvailableAsync(int roomId, DateOnly checkIn, DateOnly checkOut, int? excludeBookingId = null);
        Task<bool> DeleteAsync(int id);
    }
}
