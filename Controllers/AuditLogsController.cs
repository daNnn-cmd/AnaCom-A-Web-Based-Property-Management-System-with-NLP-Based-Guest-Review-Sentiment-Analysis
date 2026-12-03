using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AuditLogsController : ControllerBase
    {
        private readonly IAuditLogService _auditLogService;

        public AuditLogsController(IAuditLogService auditLogService)
        {
            _auditLogService = auditLogService;
        }

        // GET: api/auditlogs
        [HttpGet]
        public async Task<ActionResult<IEnumerable<AuditLogResponseDto>>> GetAll()
        {
            var logs = await _auditLogService.GetAllAsync();
            return Ok(logs);
        }

        // GET: api/auditlogs/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<AuditLogResponseDto>> GetById(int id)
        {
            var log = await _auditLogService.GetByIdAsync(id);
            if (log == null) return NotFound();
            return Ok(log);
        }

        // POST: api/auditlogs
        [Authorize]
        [HttpPost]
        public async Task<ActionResult<AuditLogResponseDto>> Create([FromBody] CreateAuditLogDto dto)
        {
            if (string.IsNullOrEmpty(dto.Username))
            {
                dto.Username = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value 
                               ?? User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value;
            }
            if (string.IsNullOrEmpty(dto.Role))
            {
                dto.Role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
            }
            if (!dto.UserId.HasValue)
            {
                var sub = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value 
                          ?? User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)?.Value;
                if (int.TryParse(sub, out var parsedId)) dto.UserId = parsedId;
            }
            if (string.IsNullOrEmpty(dto.IPAddress))
            {
                dto.IPAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            }

            var log = await _auditLogService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = log.LogId }, log);
        }
    }
}

