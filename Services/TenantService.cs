using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class TenantService : ITenantService
    {
        private readonly ApplicationDbContext _context;

        public TenantService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<TenantResponseDto>> GetAllAsync()
        {
            return await _context.Tenants
                .Select(t => MapToResponse(t))
                .ToListAsync();
        }

        public async Task<TenantResponseDto?> GetByIdAsync(int id)
        {
            var tenant = await _context.Tenants.FindAsync(id);
            return tenant == null ? null : MapToResponse(tenant);
        }

        public async Task<TenantResponseDto> CreateAsync(CreateTenantDto dto)
        {
            var tenant = new Tenant
            {
                TenantName = dto.TenantName,
                Email = dto.Email,
                Phone = dto.Phone,
                Address = dto.Address,
                Status = dto.Status
            };

            _context.Tenants.Add(tenant);
            await _context.SaveChangesAsync();

            return MapToResponse(tenant);
        }

        public async Task<TenantResponseDto?> UpdateAsync(int id, UpdateTenantDto dto)
        {
            var tenant = await _context.Tenants.FindAsync(id);
            if (tenant == null) return null;

            tenant.TenantName = dto.TenantName;
            tenant.Email = dto.Email;
            tenant.Phone = dto.Phone;
            tenant.Address = dto.Address;
            tenant.Status = dto.Status;

            await _context.SaveChangesAsync();

            return MapToResponse(tenant);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var tenant = await _context.Tenants.FindAsync(id);
            if (tenant == null) return false;

            _context.Tenants.Remove(tenant);
            await _context.SaveChangesAsync();

            return true;
        }

        private static TenantResponseDto MapToResponse(Tenant tenant) => new()
        {
            TenantId = tenant.TenantId,
            TenantName = tenant.TenantName,
            Email = tenant.Email,
            Phone = tenant.Phone,
            Address = tenant.Address,
            Status = tenant.Status
        };    }
}

