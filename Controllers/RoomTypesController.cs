using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class RoomTypesController : ControllerBase
    {
        private readonly IRoomTypeService _roomTypeService;
        private readonly IAuditLogService _auditLogService;
        private readonly IWebHostEnvironment _environment;

        public RoomTypesController(IRoomTypeService roomTypeService, IAuditLogService auditLogService, IWebHostEnvironment environment)
        {
            _roomTypeService = roomTypeService;
            _auditLogService = auditLogService;
            _environment = environment;
        }

        private (int? Id, string Email, string Role) GetPerformer()
        {
            var sub = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                ?? User.FindFirst("sub")?.Value;
            int? id = int.TryParse(sub, out var pid) ? pid : null;
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value
                ?? User.FindFirst("email")?.Value
                ?? User.Identity?.Name
                ?? "partner@anacom.com";
            var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value
                ?? User.FindFirst("role")?.Value
                ?? "Partner";
            return (id, email, role);
        }

        // GET: api/roomtypes
        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<RoomTypeResponseDto>>> GetAll([FromQuery] int? hotelId = null)
        {
            var roomTypes = await _roomTypeService.GetAllAsync(hotelId);
            return Ok(roomTypes);
        }

        // GET: api/roomtypes/{id}
        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<RoomTypeResponseDto>> GetById(int id)
        {
            var roomType = await _roomTypeService.GetByIdAsync(id);
            if (roomType == null) return NotFound();
            return Ok(roomType);
        }

        // POST: api/roomtypes
        [HttpPost]
        public async Task<ActionResult<RoomTypeResponseDto>> Create([FromBody] CreateRoomTypeDto dto)
        {
            var roomType = await _roomTypeService.CreateAsync(dto);
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Create Room Type", $"Added room type '{roomType.TypeName}' (₱{roomType.PricePerNight}) for hotel #{roomType.HotelId}", ip);
            return CreatedAtAction(nameof(GetById), new { id = roomType.RoomTypeId }, roomType);
        }

        // PUT: api/roomtypes/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<RoomTypeResponseDto>> Update(int id, [FromBody] UpdateRoomTypeDto dto)
        {
            var roomType = await _roomTypeService.UpdateAsync(id, dto);
            if (roomType == null) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Update Room Type", $"Updated room type #{id} '{roomType.TypeName}' (₱{roomType.PricePerNight})", ip);
            return Ok(roomType);
        }

        // DELETE: api/roomtypes/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var existing = await _roomTypeService.GetByIdAsync(id);
            var result = await _roomTypeService.DeleteAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Archive Room Type", $"Archived room type #{id} '{existing?.TypeName}'", ip);
            return NoContent();
        }

        // PUT: api/roomtypes/{id}/restore
        [HttpPut("{id}/restore")]
        public async Task<IActionResult> Restore(int id)
        {
            var existing = await _roomTypeService.GetByIdAsync(id);
            var result = await _roomTypeService.RestoreAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Restore Room Type", $"Restored room type #{id} '{existing?.TypeName}'", ip);
            return NoContent();
        }

        // POST: api/roomtypes/upload-photo
        // POST: api/roomtypes/{id}/upload-photo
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
            var uploadsFolder = Path.Combine(rootPath, "uploads", "rooms");
            if (!Directory.Exists(uploadsFolder))
            {
                Directory.CreateDirectory(uploadsFolder);
            }

            var uniqueFileName = $"room_{Guid.NewGuid():N}{extension}";
            var physicalPath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var stream = new FileStream(physicalPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativeUrl = $"/uploads/rooms/{uniqueFileName}";

            RoomTypeResponseDto? updated = null;

            // If a room type ID was specified, append this new photo to the room's gallery in DB
            if (id.HasValue && id.Value > 0)
            {
                var existing = await _roomTypeService.GetByIdAsync(id.Value);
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

                    updated = await _roomTypeService.UpdateAsync(id.Value, new UpdateRoomTypeDto
                    {
                        TypeName = existing.TypeName,
                        Description = existing.Description,
                        PricePerNight = existing.PricePerNight,
                        Capacity = existing.Capacity,
                        Amenities = existing.Amenities,
                        ImageUrl = primaryImage,
                        Images = System.Text.Json.JsonSerializer.Serialize(galleryList)
                    });
                }
            }

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Upload Room Photo", $"Uploaded photo '{uniqueFileName}' for room type #{id}", ip);

            return Ok(new { url = relativeUrl, fileName = uniqueFileName, roomType = updated });
        }

        // DELETE: api/roomtypes/{id}/photos
        [HttpDelete("{id}/photos")]
        public async Task<IActionResult> DeletePhoto(int id, [FromQuery] string photoUrl)
        {
            if (string.IsNullOrWhiteSpace(photoUrl))
            {
                return BadRequest(new { error = "photoUrl is required." });
            }

            var existing = await _roomTypeService.GetByIdAsync(id);
            if (existing == null) return NotFound();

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

            galleryList.RemoveAll(p => string.Equals(p, photoUrl, StringComparison.OrdinalIgnoreCase));

            var newPrimary = existing.ImageUrl;
            if (string.Equals(existing.ImageUrl, photoUrl, StringComparison.OrdinalIgnoreCase))
            {
                newPrimary = galleryList.FirstOrDefault();
            }

            var updated = await _roomTypeService.UpdateAsync(id, new UpdateRoomTypeDto
            {
                TypeName = existing.TypeName,
                Description = existing.Description,
                PricePerNight = existing.PricePerNight,
                Capacity = existing.Capacity,
                Amenities = existing.Amenities,
                ImageUrl = newPrimary,
                Images = galleryList.Count > 0 ? System.Text.Json.JsonSerializer.Serialize(galleryList) : null
            });

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Delete Room Photo", $"Deleted photo from room type #{id}", ip);

            return Ok(updated);
        }

        // PUT: api/roomtypes/{id}/primary-photo
        [HttpPut("{id}/primary-photo")]
        public async Task<IActionResult> SetPrimaryPhoto(int id, [FromQuery] string photoUrl)
        {
            if (string.IsNullOrWhiteSpace(photoUrl))
            {
                return BadRequest(new { error = "photoUrl is required." });
            }

            var existing = await _roomTypeService.GetByIdAsync(id);
            if (existing == null) return NotFound();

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

            if (!galleryList.Contains(photoUrl))
            {
                galleryList.Insert(0, photoUrl);
            }

            var updated = await _roomTypeService.UpdateAsync(id, new UpdateRoomTypeDto
            {
                TypeName = existing.TypeName,
                Description = existing.Description,
                PricePerNight = existing.PricePerNight,
                Capacity = existing.Capacity,
                Amenities = existing.Amenities,
                ImageUrl = photoUrl,
                Images = System.Text.Json.JsonSerializer.Serialize(galleryList)
            });

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Set Primary Room Photo", $"Set cover photo for room type #{id}", ip);

            return Ok(updated);
        }
    }
}

