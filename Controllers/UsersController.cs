using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _userService;
        private readonly IAuditLogService _auditLogService;

        public UsersController(IUserService userService, IAuditLogService auditLogService)
        {
            _userService = userService;
            _auditLogService = auditLogService;
        }

        // GET: api/users
        [HttpGet]
        public async Task<ActionResult<IEnumerable<UserResponseDto>>> GetAll()
        {
            var users = await _userService.GetAllAsync();
            return Ok(users);
        }

        // GET: api/users/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<UserResponseDto>> GetById(int id)
        {
            var user = await _userService.GetByIdAsync(id);
            if (user == null) return NotFound();
            return Ok(user);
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

        // POST: api/users
        [HttpPost]
        public async Task<ActionResult<UserResponseDto>> Create([FromBody] CreateUserDto dto)
        {
            try
            {
                var user = await _userService.CreateAsync(dto);
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var (performerId, performerEmail, performerRole) = GetPerformer();
                await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Create User", $"Created new user account '{user.FullName}' ({user.Email}, Role: {user.Role})", ip);
                return CreatedAtAction(nameof(GetById), new { id = user.UserId }, user);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // PUT: api/users/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<UserResponseDto>> Update(int id, [FromBody] UpdateUserDto dto)
        {
            var user = await _userService.UpdateAsync(id, dto);
            if (user == null) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Update User", $"Updated user account #{id} '{user.FullName}' ({user.Email}, Role: {user.Role})", ip);
            return Ok(user);
        }

        // DELETE: api/users/{id} (Soft delete / Archive)
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var target = await _userService.GetByIdAsync(id);
            var result = await _userService.DeleteAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Archive User", $"Archived user account #{id} '{target?.FullName}' ({target?.Email}, Role: {target?.Role})", ip);
            return NoContent();
        }

        // PUT: api/users/{id}/restore (Unarchive / Restore)
        [HttpPut("{id}/restore")]
        public async Task<IActionResult> Restore(int id)
        {
            var target = await _userService.GetByIdAsync(id);
            var result = await _userService.RestoreAsync(id);
            if (!result) return NotFound();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            var (performerId, performerEmail, performerRole) = GetPerformer();
            await _auditLogService.LogActionAsync(performerId, performerEmail, performerRole, "Restore User", $"Restored user account #{id} '{target?.FullName}' ({target?.Email}, Role: {target?.Role})", ip);
            return NoContent();
        }
    }
}

