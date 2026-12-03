using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IHotelService
    {
        Task<IEnumerable<HotelResponseDto>> GetAllAsync();
        Task<HotelResponseDto?> GetByIdAsync(int id);
        Task<HotelResponseDto> CreateAsync(CreateHotelDto dto);
        Task<HotelResponseDto?> UpdateAsync(int id, UpdateHotelDto dto);
        Task<bool> DeleteAsync(int id);
        Task<bool> RestoreAsync(int id);
    }
}

