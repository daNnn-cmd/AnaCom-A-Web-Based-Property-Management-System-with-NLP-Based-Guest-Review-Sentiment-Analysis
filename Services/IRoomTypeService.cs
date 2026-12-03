using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IRoomTypeService
    {
        Task<IEnumerable<RoomTypeResponseDto>> GetAllAsync(int? hotelId = null);
        Task<RoomTypeResponseDto?> GetByIdAsync(int id);
        Task<RoomTypeResponseDto> CreateAsync(CreateRoomTypeDto dto);
        Task<RoomTypeResponseDto?> UpdateAsync(int id, UpdateRoomTypeDto dto);
        Task<bool> DeleteAsync(int id);
        Task<bool> RestoreAsync(int id);
    }
}

