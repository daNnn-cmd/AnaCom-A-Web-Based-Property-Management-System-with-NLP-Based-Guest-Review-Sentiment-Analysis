using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class HotelService : IHotelService
    {
        private readonly ApplicationDbContext _context;

        public HotelService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<HotelResponseDto>> GetAllAsync()
        {
            var hotels = await _context.Hotels
                .Include(h => h.Reviews)
                .Include(h => h.RoomTypes)
                .OrderByDescending(h => h.HotelId)
                .ToListAsync();

            return hotels.Select(MapToResponse);
        }

        public async Task<HotelResponseDto?> GetByIdAsync(int id)
        {
            var hotel = await _context.Hotels
                .Include(h => h.Reviews)
                .Include(h => h.RoomTypes)
                .FirstOrDefaultAsync(h => h.HotelId == id);

            return hotel == null ? null : MapToResponse(hotel);
        }

        public async Task<HotelResponseDto> CreateAsync(CreateHotelDto dto)
        {
            Tenant? tenant = null;
            if (dto.TenantId > 0)
            {
                tenant = await _context.Tenants.FindAsync(dto.TenantId);
            }

            if (tenant == null)
            {
                var cleanEmailName = new string(dto.HotelName.ToLower().Where(char.IsLetterOrDigit).ToArray());
                tenant = new Tenant
                {
                    TenantName = $"{dto.HotelName} Management",
                    Email = $"contact@{cleanEmailName}.com",
                    Address = dto.Address,
                    Phone = "+63 82 200 0000",
                    Status = "Active"
                };
                _context.Tenants.Add(tenant);
                await _context.SaveChangesAsync();
            }

            var hotel = new Hotel
            {
                TenantId = tenant.TenantId,
                HotelName = dto.HotelName,
                HotelType = dto.HotelType,
                Address = dto.Address,
                City = string.IsNullOrWhiteSpace(dto.City) ? "Davao City" : dto.City,
                Country = string.IsNullOrWhiteSpace(dto.Country) ? "Philippines" : dto.Country,
                Description = dto.Description,
                ImageUrl = dto.ImageUrl,
                Images = dto.Images,
                PricePerNight = dto.PricePerNight
            };

            _context.Hotels.Add(hotel);
            await _context.SaveChangesAsync();

            // Automatically provision initial room configurations for immediate booking availability
            try
            {
                var standardPrice = dto.PricePerNight ?? (dto.HotelType == "Resort" ? 4500m : (dto.HotelType == "Inn" ? 1800m : 3200m));
                var suitePrice = (dto.PricePerNight.HasValue ? dto.PricePerNight.Value * 1.6m : (dto.HotelType == "Resort" ? 7500m : (dto.HotelType == "Inn" ? 2800m : 5600m)));

                var standardType = new RoomType
                {
                    HotelId = hotel.HotelId,
                    TypeName = "Deluxe King Room",
                    Description = "Spacious modern room with king bed, high-speed WiFi, and panoramic city views.",
                    PricePerNight = standardPrice,
                    Capacity = 2,
                    Amenities = "Free High-Speed WiFi, Air Conditioning, Flat-Screen TV, Private Bath"
                };

                var suiteType = new RoomType
                {
                    HotelId = hotel.HotelId,
                    TypeName = "Executive Suite",
                    Description = "Premium suite with separate living area, luxury bath, and complimentary breakfast.",
                    PricePerNight = suitePrice,
                    Capacity = 4,
                    Amenities = "Free High-Speed WiFi, Air Conditioning, Living Area, Bathtub, Free Breakfast"
                };

                _context.RoomTypes.AddRange(standardType, suiteType);
                await _context.SaveChangesAsync();

                var r101 = new Room { RoomTypeId = standardType.RoomTypeId, RoomNumber = "101", FloorNumber = 1, Status = "Available" };
                var r102 = new Room { RoomTypeId = standardType.RoomTypeId, RoomNumber = "102", FloorNumber = 1, Status = "Available" };
                var r201 = new Room { RoomTypeId = suiteType.RoomTypeId, RoomNumber = "201", FloorNumber = 2, Status = "Available" };
                _context.Rooms.AddRange(r101, r102, r201);
                await _context.SaveChangesAsync();
            }
            catch
            {
                // Continue returning hotel even if room provisioning fails
            }

            return MapToResponse(hotel);
        }

        public async Task<HotelResponseDto?> UpdateAsync(int id, UpdateHotelDto dto)
        {
            var hotel = await _context.Hotels
                .Include(h => h.Reviews)
                .Include(h => h.RoomTypes)
                .FirstOrDefaultAsync(h => h.HotelId == id);
            if (hotel == null) return null;

            hotel.HotelName = dto.HotelName;
            hotel.HotelType = dto.HotelType;
            hotel.Address = dto.Address;
            hotel.City = dto.City;
            hotel.Country = dto.Country;
            hotel.Description = dto.Description;

            if (dto.ImageUrl != null)
            {
                hotel.ImageUrl = dto.ImageUrl;
            }
            if (dto.Images != null)
            {
                hotel.Images = dto.Images;
            }
            if (dto.PricePerNight.HasValue && dto.PricePerNight.Value > 0)
            {
                hotel.PricePerNight = dto.PricePerNight.Value;

                // Synchronize active room types with the new property starting price!
                if (hotel.RoomTypes != null && hotel.RoomTypes.Any())
                {
                    var activeRoomTypes = hotel.RoomTypes
                        .Where(rt => !rt.IsArchived)
                        .OrderBy(rt => rt.PricePerNight)
                        .ToList();

                    if (activeRoomTypes.Any())
                    {
                        var baseRoomType = activeRoomTypes.First();
                        var oldBasePrice = baseRoomType.PricePerNight;
                        var newBasePrice = dto.PricePerNight.Value;
                        var diff = newBasePrice - oldBasePrice;

                        baseRoomType.PricePerNight = newBasePrice;

                        // Adjust any additional room types by the difference so relative pricing remains consistent
                        foreach (var otherRt in activeRoomTypes.Skip(1))
                        {
                            if (diff != 0)
                            {
                                otherRt.PricePerNight = Math.Max(newBasePrice + 100m, otherRt.PricePerNight + diff);
                            }
                        }
                    }
                }
            }

            await _context.SaveChangesAsync();

            return MapToResponse(hotel);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var hotel = await _context.Hotels.FindAsync(id);
            if (hotel == null) return false;

            hotel.IsArchived = true;
            hotel.ArchivedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            return true;
        }

        public async Task<bool> RestoreAsync(int id)
        {
            var hotel = await _context.Hotels.FindAsync(id);
            if (hotel == null) return false;

            hotel.IsArchived = false;
            hotel.ArchivedAt = null;
            await _context.SaveChangesAsync();

            return true;
        }

        private static HotelResponseDto MapToResponse(Hotel hotel)
        {
            var validReviews = hotel.Reviews?.ToList() ?? new List<Review>();
            var count = validReviews.Count;
            var avg = count > 0 ? Math.Round(validReviews.Average(r => (double)r.Rating), 1) : 0.0;

            decimal startingPrice = hotel.PricePerNight ?? 2000m;
            if (hotel.RoomTypes != null && hotel.RoomTypes.Any(rt => !rt.IsArchived))
            {
                var minRoomPrice = hotel.RoomTypes.Where(rt => !rt.IsArchived).Min(rt => rt.PricePerNight);
                if (minRoomPrice > 0)
                {
                    startingPrice = minRoomPrice;
                }
            }

            return new HotelResponseDto
            {
                HotelId = hotel.HotelId,
                TenantId = hotel.TenantId,
                HotelName = hotel.HotelName,
                HotelType = hotel.HotelType,
                Address = hotel.Address,
                City = hotel.City,
                Country = hotel.Country,
                Description = hotel.Description,
                ImageUrl = hotel.ImageUrl,
                Images = hotel.Images,
                PricePerNight = startingPrice,
                Rating = avg,
                TotalReviews = count,
                IsArchived = hotel.IsArchived,
                ArchivedAt = hotel.ArchivedAt
            };
        }
    }
}

