using System.Security.Claims;
using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class UserLoyaltyController : ControllerBase
    {
        private readonly IUserLoyaltyService _userLoyaltyService;
        private readonly IAuditLogService _auditLogService;

        public UserLoyaltyController(IUserLoyaltyService userLoyaltyService, IAuditLogService auditLogService)
        {
            _userLoyaltyService = userLoyaltyService;
            _auditLogService = auditLogService;
        }

        private (int? Id, string Email, string Role) GetPerformer()
        {
            var sub = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
            int? id = int.TryParse(sub, out var pid) ? pid : null;
            var email = User.FindFirst(ClaimTypes.Email)?.Value ?? User.FindFirst("email")?.Value ?? User.Identity?.Name ?? "admin@anacom.com";
            var role = User.FindFirst(ClaimTypes.Role)?.Value ?? User.FindFirst("role")?.Value ?? "Admin";
            return (id, email, role);
        }

        // GET: api/userloyalty (Admin only)
        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<IEnumerable<UserLoyaltyResponseDto>>> GetAll()
        {
            var loyalties = await _userLoyaltyService.GetAllAsync();
            return Ok(loyalties);
        }

        // GET: api/userloyalty/my-status
        [HttpGet("my-status")]
        public async Task<ActionResult<UserLoyaltyResponseDto>> GetMyStatus()
        {
            var (id, _, _) = GetPerformer();
            if (id == null) return Unauthorized();
            var loyalty = await _userLoyaltyService.GetByUserIdAsync(id.Value);
            if (loyalty == null) return NotFound();
            return Ok(loyalty);
        }

        // GET: api/userloyalty/user/{userId}
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<UserLoyaltyResponseDto>> GetByUserId(int userId)
        {
            var (id, _, role) = GetPerformer();
            if (role != "Admin" && id != userId) return Forbid();

            var loyalty = await _userLoyaltyService.GetByUserIdAsync(userId);
            if (loyalty == null) return NotFound();
            return Ok(loyalty);
        }

        // GET: api/userloyalty/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<UserLoyaltyResponseDto>> GetById(int id)
        {
            var loyalty = await _userLoyaltyService.GetByIdAsync(id);
            if (loyalty == null) return NotFound();

            var (userId, _, role) = GetPerformer();
            if (role != "Admin" && userId != loyalty.UserId) return Forbid();

            return Ok(loyalty);
        }

        // POST: api/userloyalty (Admin only)
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<UserLoyaltyResponseDto>> Create([FromBody] CreateUserLoyaltyDto dto)
        {
            var loyalty = await _userLoyaltyService.CreateAsync(dto);

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Enroll Guest Loyalty",
                $"Enrolled guest #{loyalty.UserId} ({loyalty.FullName}) in Loyalty Program (Tier: {loyalty.TierName}, Points: {loyalty.Points})",
                ip, "Success");

            return CreatedAtAction(nameof(GetById), new { id = loyalty.LoyaltyId }, loyalty);
        }

        // PUT: api/userloyalty/{id} (Admin only)
        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<UserLoyaltyResponseDto>> Update(int id, [FromBody] UpdateUserLoyaltyDto dto)
        {
            var loyalty = await _userLoyaltyService.UpdateAsync(id, dto);
            if (loyalty == null) return NotFound();

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Adjust Loyalty Points",
                $"Adjusted loyalty points for guest #{loyalty.UserId} '{loyalty.FullName}' to {loyalty.Points} points (Tier: {loyalty.TierName})",
                ip, "Success");

            return Ok(loyalty);
        }

        // DELETE: api/userloyalty/{id} (Admin only)
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _userLoyaltyService.DeleteAsync(id);
            if (!result) return NotFound();

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Remove Guest Loyalty",
                $"Removed guest loyalty profile #{id}",
                ip, "Success");

            return NoContent();
        }
    }
}
