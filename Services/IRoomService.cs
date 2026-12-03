using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IRoomService
    {
        Task<IEnumerable<RoomResponseDto>> GetAllAsync(int? roomTypeId = null, int? hotelId = null);
        Task<RoomResponseDto?> GetByIdAsync(int id);
        Task<RoomResponseDto> CreateAsync(CreateRoomDto dto);
        Task<RoomResponseDto?> UpdateAsync(int id, UpdateRoomDto dto);
        Task<bool> DeleteAsync(int id);
        Task<bool> RestoreAsync(int id);
        Task<IEnumerable<RoomTypeAvailabilityDto>> CheckAvailabilityAsync(int hotelId, DateOnly checkIn, DateOnly checkOut, int guests);
    }
}
