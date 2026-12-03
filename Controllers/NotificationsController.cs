using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class NotificationsController : ControllerBase
    {
        private readonly INotificationService _service;

        public NotificationsController(INotificationService service)
        {
            _service = service;
        }

        [AllowAnonymous]
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IEnumerable<NotificationResponseDto>>> GetUserNotifications(int userId)
        {
            var notifications = await _service.GetByUserIdAsync(userId);
            return Ok(notifications);
        }

        [AllowAnonymous]
        [HttpGet("hotel/{hotelId}")]
        public async Task<ActionResult<IEnumerable<NotificationResponseDto>>> GetHotelNotifications(int hotelId, [FromQuery] int? userId = null)
        {
            var notifications = await _service.GetByHotelIdAsync(hotelId, userId);
            return Ok(notifications);
        }

        [AllowAnonymous]
        [HttpPut("{id}/read")]
        public async Task<IActionResult> MarkAsRead(int id)
        {
            var success = await _service.MarkAsReadAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }

        [AllowAnonymous]
        [HttpPut("read-all/hotel/{hotelId}")]
        public async Task<IActionResult> MarkAllAsReadByHotel(int hotelId, [FromQuery] int? userId = null)
        {
            await _service.MarkAllAsReadByHotelAsync(hotelId, userId);
            return NoContent();
        }
    }
}
