using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class RoomsController : ControllerBase
    {
        private readonly IRoomService _roomService;
        private readonly IAuditLogService _auditLogService;

        public RoomsController(IRoomService roomService, IAuditLogService auditLogService)
        {
            _roomService = roomService;
            _auditLogService = auditLogService;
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

        // GET: api/rooms
        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<RoomResponseDto>>> GetAll([FromQuery] int? roomTypeId = null, [FromQuery] int? hotelId = null)
        {
            var rooms = await _roomService.GetAllAsync(roomTypeId, hotelId);
            return Ok(rooms);
        }

        // GET: api/rooms/availability
        [AllowAnonymous]
        [HttpGet("availability")]
        public async Task<ActionResult<IEnumerable<RoomTypeAvailabilityDto>>> GetAvailability(
            [FromQuery] int hotelId,
            [FromQuery] DateOnly? checkIn = null,
            [FromQuery] DateOnly? checkOut = null,
            [FromQuery] int guests = 1)
        {
            var start = checkIn ?? DateOnly.FromDateTime(DateTime.UtcNow);
            var end = checkOut ?? start.AddDays(1);
            if (end <= start) end = start.AddDays(1);

            var availability = await _roomService.CheckAvailabilityAsync(hotelId, start, end, guests);
            return Ok(availability);
        }

        // GET: api/rooms/{id}
        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<RoomResponseDto>> GetById(int id)
        {
            var room = await _roomService.GetByIdAsync(id);
            if (room == null) return NotFound();
            return Ok(room);
        }

        // POST: api/rooms
        [HttpPost]
        public async Task<ActionResult<RoomResponseDto>> Create([FromBody] CreateRoomDto dto)
        {
            var room = await _roomService.CreateAsync(dto);
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Create Room", $"Added room '{room.RoomNumber}' (Floor {room.FloorNumber}) for room type #{room.RoomTypeId}", ip);
            return CreatedAtAction(nameof(GetById), new { id = room.RoomId }, room);
        }

        // PUT: api/rooms/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<RoomResponseDto>> Update(int id, [FromBody] UpdateRoomDto dto)
        {
            var room = await _roomService.UpdateAsync(id, dto);
            if (room == null) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Update Room", $"Updated room #{id} '{room.RoomNumber}' to {room.Status}", ip);
            return Ok(room);
        }

        // DELETE: api/rooms/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var existing = await _roomService.GetByIdAsync(id);
            var result = await _roomService.DeleteAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Archive Room", $"Archived room #{id} '{existing?.RoomNumber}'", ip);
            return NoContent();
        }

        // PUT: api/rooms/{id}/restore
        [HttpPut("{id}/restore")]
        public async Task<IActionResult> Restore(int id)
        {
            var existing = await _roomService.GetByIdAsync(id);
            var result = await _roomService.RestoreAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Restore Room", $"Restored room #{id} '{existing?.RoomNumber}'", ip);
            return NoContent();
        }
    }
}

