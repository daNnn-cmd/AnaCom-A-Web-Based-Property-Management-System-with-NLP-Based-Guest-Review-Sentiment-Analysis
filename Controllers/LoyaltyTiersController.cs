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
    public class LoyaltyTiersController : ControllerBase
    {
        private readonly ILoyaltyTierService _loyaltyTierService;
        private readonly IAuditLogService _auditLogService;

        public LoyaltyTiersController(ILoyaltyTierService loyaltyTierService, IAuditLogService auditLogService)
        {
            _loyaltyTierService = loyaltyTierService;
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

        // GET: api/loyaltytiers
        [HttpGet]
        public async Task<ActionResult<IEnumerable<LoyaltyTierResponseDto>>> GetAll()
        {
            var tiers = await _loyaltyTierService.GetAllAsync();
            return Ok(tiers);
        }

        // GET: api/loyaltytiers/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<LoyaltyTierResponseDto>> GetById(int id)
        {
            var tier = await _loyaltyTierService.GetByIdAsync(id);
            if (tier == null) return NotFound();
            return Ok(tier);
        }

        // POST: api/loyaltytiers (Admin only)
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<LoyaltyTierResponseDto>> Create([FromBody] CreateLoyaltyTierDto dto)
        {
            var tier = await _loyaltyTierService.CreateAsync(dto);

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Create Loyalty Tier",
                $"Created loyalty tier '{tier.TierName}' (Min Points: {tier.MinPoints}, Discount: {tier.DiscountPercent}%)",
                ip, "Success");

            return CreatedAtAction(nameof(GetById), new { id = tier.TierId }, tier);
        }

        // PUT: api/loyaltytiers/{id} (Admin only)
        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<LoyaltyTierResponseDto>> Update(int id, [FromBody] UpdateLoyaltyTierDto dto)
        {
            var tier = await _loyaltyTierService.UpdateAsync(id, dto);
            if (tier == null) return NotFound();

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Update Loyalty Tier",
                $"Updated loyalty tier #{id} '{tier.TierName}' (Min Points: {tier.MinPoints}, Discount: {tier.DiscountPercent}%)",
                ip, "Success");

            return Ok(tier);
        }

        // DELETE: api/loyaltytiers/{id} (Admin only)
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _loyaltyTierService.DeleteAsync(id);
            if (!result) return NotFound();

            var performer = GetPerformer();
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            await _auditLogService.LogActionAsync(
                performer.Id, performer.Email, performer.Role,
                "Delete Loyalty Tier",
                $"Deleted loyalty tier #{id}",
                ip, "Success");

            return NoContent();
        }
    }
}
