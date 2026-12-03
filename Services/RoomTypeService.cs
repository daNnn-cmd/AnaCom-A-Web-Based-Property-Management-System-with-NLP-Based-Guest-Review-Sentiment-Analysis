using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class RoomTypeService : IRoomTypeService
    {
        private readonly ApplicationDbContext _context;

        public RoomTypeService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<RoomTypeResponseDto>> GetAllAsync(int? hotelId = null)
        {
            var query = _context.RoomTypes
                .Include(r => r.Rooms)
                .AsQueryable();

            if (hotelId.HasValue && hotelId.Value > 0)
            {
                query = query.Where(r => r.HotelId == hotelId.Value);
            }

            return await query
                .OrderBy(r => r.PricePerNight)
                .Select(r => MapToResponse(r))
                .ToListAsync();
        }

        public async Task<RoomTypeResponseDto?> GetByIdAsync(int id)
        {
            var roomType = await _context.RoomTypes.FindAsync(id);
            return roomType == null ? null : MapToResponse(roomType);
        }

        public async Task<RoomTypeResponseDto> CreateAsync(CreateRoomTypeDto dto)
        {
            var roomType = new RoomType
            {
                HotelId = dto.HotelId,
                TypeName = dto.TypeName,
                Description = dto.Description,
                PricePerNight = dto.PricePerNight,
                Capacity = dto.Capacity,
                Amenities = dto.Amenities,
                ImageUrl = dto.ImageUrl,
                Images = dto.Images
            };

            _context.RoomTypes.Add(roomType);
            await _context.SaveChangesAsync();

            await SyncHotelStartingPriceAsync(roomType.HotelId);

            return MapToResponse(roomType);
        }

        public async Task<RoomTypeResponseDto?> UpdateAsync(int id, UpdateRoomTypeDto dto)
        {
            var roomType = await _context.RoomTypes.FindAsync(id);
            if (roomType == null) return null;

            roomType.TypeName = dto.TypeName;
            roomType.Description = dto.Description;
            roomType.PricePerNight = dto.PricePerNight;
            roomType.Capacity = dto.Capacity;
            roomType.Amenities = dto.Amenities;
            roomType.ImageUrl = dto.ImageUrl;
            roomType.Images = dto.Images;

            await _context.SaveChangesAsync();

            await SyncHotelStartingPriceAsync(roomType.HotelId);

            return MapToResponse(roomType);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var roomType = await _context.RoomTypes
                .Include(r => r.Rooms)
                .FirstOrDefaultAsync(r => r.RoomTypeId == id);
            if (roomType == null) return false;

            roomType.IsArchived = true;
            roomType.ArchivedAt = DateTime.UtcNow;

            if (roomType.Rooms != null)
            {
                foreach (var room in roomType.Rooms)
                {
                    room.IsArchived = true;
                    room.ArchivedAt = DateTime.UtcNow;
                }
            }

            await _context.SaveChangesAsync();

            await SyncHotelStartingPriceAsync(roomType.HotelId);
            return true;
        }

        public async Task<bool> RestoreAsync(int id)
        {
            var roomType = await _context.RoomTypes
                .Include(r => r.Rooms)
                .FirstOrDefaultAsync(r => r.RoomTypeId == id);
            if (roomType == null) return false;

            roomType.IsArchived = false;
            roomType.ArchivedAt = null;

            if (roomType.Rooms != null)
            {
                foreach (var room in roomType.Rooms)
                {
                    room.IsArchived = false;
                    room.ArchivedAt = null;
                }
            }

            await _context.SaveChangesAsync();

            await SyncHotelStartingPriceAsync(roomType.HotelId);
            return true;
        }

        private async Task SyncHotelStartingPriceAsync(int hotelId)
        {
            try
            {
                var minPrice = await _context.RoomTypes
                    .Where(rt => rt.HotelId == hotelId && !rt.IsArchived)
                    .MinAsync(rt => (decimal?)rt.PricePerNight);

                if (minPrice.HasValue && minPrice.Value > 0)
                {
                    var hotel = await _context.Hotels.FindAsync(hotelId);
                    if (hotel != null)
                    {
                        hotel.PricePerNight = minPrice.Value;
                        await _context.SaveChangesAsync();
                    }
                }
            }
            catch
            {
                // Fallback gracefully without breaking main room transaction
            }
        }

        private static RoomTypeResponseDto MapToResponse(RoomType roomType) => new()
        {
            RoomTypeId = roomType.RoomTypeId,
            HotelId = roomType.HotelId,
            TypeName = roomType.TypeName,
            Description = roomType.Description,
            PricePerNight = roomType.PricePerNight,
            Capacity = roomType.Capacity,
            Amenities = roomType.Amenities,
            ImageUrl = roomType.ImageUrl,
            Images = roomType.Images,
            TotalRooms = roomType.Rooms != null ? roomType.Rooms.Count : 0,
            IsArchived = roomType.IsArchived,
            ArchivedAt = roomType.ArchivedAt
        };
    }
}

