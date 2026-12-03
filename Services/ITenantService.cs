using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface ITenantService
    {
        Task<IEnumerable<TenantResponseDto>> GetAllAsync();
        Task<TenantResponseDto?> GetByIdAsync(int id);
        Task<TenantResponseDto> CreateAsync(CreateTenantDto dto);
        Task<TenantResponseDto?> UpdateAsync(int id, UpdateTenantDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

