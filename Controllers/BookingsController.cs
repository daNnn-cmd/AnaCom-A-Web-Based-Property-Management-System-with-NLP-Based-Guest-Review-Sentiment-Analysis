using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class BookingsController : ControllerBase
    {
        private readonly IBookingService _bookingService;
        private readonly IAuditLogService _auditLogService;

        public BookingsController(IBookingService bookingService, IAuditLogService auditLogService)
        {
            _bookingService = bookingService;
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
                ?? "staff@anacom.com";
            var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value
                ?? User.FindFirst("role")?.Value
                ?? "Staff";
            return (id, email, role);
        }

        // GET: api/bookings
        [HttpGet]
        public async Task<ActionResult<IEnumerable<BookingResponseDto>>> GetAll()
        {
            var bookings = await _bookingService.GetAllAsync();
            return Ok(bookings);
        }

        // GET: api/bookings/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<BookingResponseDto>> GetById(int id)
        {
            var booking = await _bookingService.GetByIdAsync(id);
            if (booking == null) return NotFound();
            return Ok(booking);
        }

        // GET: api/bookings/user/{userId}
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IEnumerable<BookingResponseDto>>> GetByUserId(int userId)
        {
            var bookings = await _bookingService.GetByUserIdAsync(userId);
            return Ok(bookings);
        }

        // GET: api/bookings/hotel/{hotelId}
        [HttpGet("hotel/{hotelId}")]
        public async Task<ActionResult<IEnumerable<BookingResponseDto>>> GetByHotelId(int hotelId)
        {
            var bookings = await _bookingService.GetByHotelIdAsync(hotelId);
            return Ok(bookings);
        }

        // POST: api/bookings/public-booking (Agoda guest checkout flow)
        [AllowAnonymous]
        [HttpPost("public-booking")]
        public async Task<ActionResult<BookingResponseDto>> CreatePublicBooking([FromBody] PublicBookingDto dto)
        {
            try
            {
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var booking = await _bookingService.CreatePublicBookingAsync(dto, ip);
                return CreatedAtAction(nameof(GetById), new { id = booking.BookingId }, booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // GET: api/bookings/check-availability
        [AllowAnonymous]
        [HttpGet("check-availability")]
        public async Task<ActionResult> CheckRoomAvailability(
            [FromQuery] int roomId,
            [FromQuery] DateOnly checkIn,
            [FromQuery] DateOnly checkOut,
            [FromQuery] int? excludeBookingId = null)
        {
            if (checkOut <= checkIn)
                return BadRequest(new { error = "Check-out date must be after check-in date." });

            bool isAvailable = await _bookingService.IsRoomAvailableAsync(roomId, checkIn, checkOut, excludeBookingId);
            return Ok(new { roomId, checkIn, checkOut, isAvailable });
        }

        // POST: api/bookings
        [HttpPost]
        public async Task<ActionResult<BookingResponseDto>> Create([FromBody] CreateBookingDto dto)
        {
            try
            {
                var booking = await _bookingService.CreateAsync(dto);
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? $"User #{dto.UserId}";
                var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "Guest";
                await _auditLogService.LogActionAsync(dto.UserId, userEmail, userRole, "Create Booking", $"Created booking #{booking.BookingId} for {booking.HotelName ?? "Hotel"} (Room {booking.RoomNumber ?? dto.RoomId.ToString()})", ip);
                return CreatedAtAction(nameof(GetById), new { id = booking.BookingId }, booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // POST: api/bookings/{id}/check-in
        [HttpPost("{id}/check-in")]
        public async Task<ActionResult<BookingResponseDto>> CheckIn(int id)
        {
            try
            {
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var (staffId, _, _) = GetPerformer();
                var booking = await _bookingService.CheckInAsync(id, staffId, ip);
                if (booking == null) return NotFound(new { error = "Booking not found." });
                return Ok(booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                var msg = ex.InnerException != null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
                return StatusCode(500, new { error = $"Check-in failed: {msg}" });
            }
        }

        // POST: api/bookings/{id}/early-checkout
        [HttpPost("{id}/early-checkout")]
        public async Task<ActionResult<BookingResponseDto>> EarlyCheckout(int id, [FromBody] EarlyCheckoutDto dto)
        {
            try
            {
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var (staffId, _, _) = GetPerformer();
                var booking = await _bookingService.EarlyCheckoutAsync(id, dto, staffId, ip);
                if (booking == null) return NotFound(new { error = "Booking not found." });
                return Ok(booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // POST: api/bookings/{id}/extend-stay
        [HttpPost("{id}/extend-stay")]
        public async Task<ActionResult<BookingResponseDto>> ExtendStay(int id, [FromBody] ExtendStayDto dto)
        {
            try
            {
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var (staffId, _, _) = GetPerformer();
                var booking = await _bookingService.ExtendStayAsync(id, dto, staffId, ip);
                if (booking == null) return NotFound(new { error = "Booking not found." });
                return Ok(booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // PUT: api/bookings/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<BookingResponseDto>> Update(int id, [FromBody] UpdateBookingDto dto)
        {
            try
            {
                var booking = await _bookingService.UpdateAsync(id, dto);
                if (booking == null) return NotFound();
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "User";
                var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "Staff";
                await _auditLogService.LogActionAsync(booking.UserId, userEmail, userRole, "Update Booking Status", $"Updated booking #{id} status to '{dto.Status}'", ip);
                return Ok(booking);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // DELETE: api/bookings/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _bookingService.DeleteAsync(id);
            if (!result) return NotFound();
            return NoContent();
        }
    }
}
