using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [Route("api/complaints")]
    [Route("api/feedback")]
    [Route("api/feedbacks")]
    [ApiController]
    public class ComplaintsController : ControllerBase
    {
        private readonly IComplaintService _service;
        private readonly IAuditLogService _auditLogService;

        public ComplaintsController(IComplaintService service, IAuditLogService auditLogService)
        {
            _service = service;
            _auditLogService = auditLogService;
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<ComplaintResponseDto>>> GetAll(
            [FromQuery] string? status = null,
            [FromQuery] string? urgency = null)
        {
            var complaints = await _service.GetAllAsync(status, urgency);
            return Ok(complaints);
        }

        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<ComplaintResponseDto>> GetById(int id)
        {
            var complaint = await _service.GetByIdAsync(id);
            return complaint == null ? NotFound() : Ok(complaint);
        }

        [AllowAnonymous]
        [HttpGet("hotel/{hotelId}")]
        public async Task<ActionResult<IEnumerable<ComplaintResponseDto>>> GetByHotelId(int hotelId)
        {
            var complaints = await _service.GetByHotelIdAsync(hotelId);
            return Ok(complaints);
        }

        [AllowAnonymous]
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IEnumerable<ComplaintResponseDto>>> GetByUserId(int userId)
        {
            var complaints = await _service.GetByUserIdAsync(userId);
            return Ok(complaints);
        }

        [AllowAnonymous]
        [HttpPost]
        public async Task<ActionResult<ComplaintResponseDto>> Create([FromBody] CreateComplaintDto dto)
        {
            try
            {
                var created = await _service.CreateAsync(dto);
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? $"Guest #{dto.UserId}";
                var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "Guest";
                await _auditLogService.LogActionAsync(dto.UserId, userEmail, userRole, "Submit Feedback", $"Submitted feedback for Hotel #{dto.HotelId}: {dto.Category}", ip);
                return CreatedAtAction(nameof(GetById), new { id = created.ComplaintId }, created);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        [AllowAnonymous]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateComplaintStatusDto dto)
        {
            try
            {
                var success = await _service.UpdateStatusAsync(id, dto);
                if (!success) return NotFound();
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "Staff";
                var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "Staff";
                await _auditLogService.LogActionAsync(null, userEmail, userRole, "Update Feedback Status", $"Updated feedback #{id} status to '{dto.Status}'", ip);
                return NoContent();
            }
            catch (Exception ex)
            {
                var msg = ex.InnerException?.Message ?? ex.Message;
                return StatusCode(500, new { error = $"Failed to update feedback status: {msg}" });
            }
        }

        [Authorize]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var success = await _service.DeleteAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }

        // POST: api/complaints/upload
        [AllowAnonymous]
        [HttpPost("upload")]
        public async Task<ActionResult> UploadPhoto(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { error = "No file uploaded." });

            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(ext))
                return BadRequest(new { error = "Invalid file type. Only JPG, PNG, GIF, and WebP are allowed." });

            if (file.Length > 5 * 1024 * 1024) // 5MB limit
                return BadRequest(new { error = "File size must be less than 5MB." });

            var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "complaints");
            if (!Directory.Exists(uploadsDir))
                Directory.CreateDirectory(uploadsDir);

            var fileName = $"{Guid.NewGuid()}{ext}";
            var filePath = Path.Combine(uploadsDir, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativePath = $"/uploads/complaints/{fileName}";
            return Ok(new { path = relativePath, fileName });
        }
    }
}
