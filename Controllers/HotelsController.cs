using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class HotelsController : ControllerBase
    {
        private readonly IHotelService _hotelService;
        private readonly IAuditLogService _auditLogService;
        private readonly IWebHostEnvironment _environment;

        public HotelsController(IHotelService hotelService, IAuditLogService auditLogService, IWebHostEnvironment environment)
        {
            _hotelService = hotelService;
            _auditLogService = auditLogService;
            _environment = environment;
        }

        // POST: api/hotels/upload-photo
        [HttpPost("upload-photo")]
        [HttpPost("{id}/upload-photo")]
        [RequestSizeLimit(15_000_000)] // 15MB limit
        public async Task<IActionResult> UploadPhoto(int? id, [FromForm] IFormFile? file)
        {
            if (file == null || file.Length == 0)
            {
                file = Request.Form.Files.FirstOrDefault();
            }

            if (file == null || file.Length == 0)
            {
                return BadRequest(new { error = "No image file provided." });
            }

            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif" };
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(extension))
            {
                return BadRequest(new { error = "Only image formats (.jpg, .jpeg, .png, .webp, .gif) are supported." });
            }

            var rootPath = _environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
            var uploadsFolder = Path.Combine(rootPath, "uploads", "hotels");
            if (!Directory.Exists(uploadsFolder))
            {
                Directory.CreateDirectory(uploadsFolder);
            }

            var uniqueFileName = $"hotel_{Guid.NewGuid():N}{extension}";
            var physicalPath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var stream = new FileStream(physicalPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativeUrl = $"/uploads/hotels/{uniqueFileName}";

            // If a hotel ID was specified, also append this new photo to the hotel's gallery in DB
            if (id.HasValue && id.Value > 0)
            {
                var existing = await _hotelService.GetByIdAsync(id.Value);
                if (existing != null)
                {
                    var galleryList = new List<string>();
                    if (!string.IsNullOrWhiteSpace(existing.Images))
                    {
                        try
                        {
                            var parsed = System.Text.Json.JsonSerializer.Deserialize<List<string>>(existing.Images);
                            if (parsed != null) galleryList.AddRange(parsed);
                        }
                        catch { }
                    }

                    if (!galleryList.Contains(relativeUrl))
                    {
                        galleryList.Add(relativeUrl);
                    }

                    var primaryImage = string.IsNullOrWhiteSpace(existing.ImageUrl) ? relativeUrl : existing.ImageUrl;

                    await _hotelService.UpdateAsync(id.Value, new UpdateHotelDto
                    {
                        HotelName = existing.HotelName,
                        HotelType = existing.HotelType,
                        Address = existing.Address,
                        City = existing.City,
                        Country = existing.Country,
                        Description = existing.Description,
                        ImageUrl = primaryImage,
                        Images = System.Text.Json.JsonSerializer.Serialize(galleryList),
                        PricePerNight = existing.PricePerNight
                    });
                }
            }

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Upload Property Photo", $"Uploaded property photo '{uniqueFileName}'", ip);

            return Ok(new { url = relativeUrl, fileName = uniqueFileName });
        }

        // GET: api/hotels
        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<HotelResponseDto>>> GetAll()
        {
            var hotels = await _hotelService.GetAllAsync();
            return Ok(hotels);
        }

        // GET: api/hotels/{id}
        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<HotelResponseDto>> GetById(int id)
        {
            var hotel = await _hotelService.GetByIdAsync(id);
            if (hotel == null) return NotFound();
            return Ok(hotel);
        }

        private (int? Id, string Email, string Role) GetPerformer()
        {
            var sub = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                ?? User.FindFirst("sub")?.Value;
            int? id = int.TryParse(sub, out var pid) ? pid : null;
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value
                ?? User.FindFirst("email")?.Value
                ?? User.Identity?.Name
                ?? "admin@anacom.com";
            var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value
                ?? User.FindFirst("role")?.Value
                ?? "Admin";
            return (id, email, role);
        }

        // POST: api/hotels
        [HttpPost]
        public async Task<ActionResult<HotelResponseDto>> Create([FromBody] CreateHotelDto dto)
        {
            var hotel = await _hotelService.CreateAsync(dto);
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Create Property", $"Created property '{hotel.HotelName}' ({hotel.HotelType}) in {hotel.City}, {hotel.Country}", ip);
            return CreatedAtAction(nameof(GetById), new { id = hotel.HotelId }, hotel);
        }

        // PUT: api/hotels/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<HotelResponseDto>> Update(int id, [FromBody] UpdateHotelDto dto)
        {
            var hotel = await _hotelService.UpdateAsync(id, dto);
            if (hotel == null) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Update Property", $"Updated property #{id} '{hotel.HotelName}' ({hotel.HotelType}) in {hotel.City}", ip);
            return Ok(hotel);
        }

        // DELETE: api/hotels/{id} (Soft delete / Archive)
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var target = await _hotelService.GetByIdAsync(id);
            var result = await _hotelService.DeleteAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Archive Property", $"Archived property #{id} '{target?.HotelName}' ({target?.City})", ip);
            return NoContent();
        }

        // PUT: api/hotels/{id}/restore (Restore / Unarchive)
        [HttpPut("{id}/restore")]
        public async Task<IActionResult> Restore(int id)
        {
            var target = await _hotelService.GetByIdAsync(id);
            var result = await _hotelService.RestoreAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Restore Property", $"Restored property #{id} '{target?.HotelName}' ({target?.City})", ip);
            return NoContent();
        }
    }
}

