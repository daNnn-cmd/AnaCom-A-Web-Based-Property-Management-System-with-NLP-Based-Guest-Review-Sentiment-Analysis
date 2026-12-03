using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateAuditLogDto
    {
        public int? UserId { get; set; } 
        public string? Username { get; set; }
        public string? Role { get; set; }

        [Required]
        [StringLength(100)]
        public string Action { get; set; } = string.Empty;

        public string? Details { get; set; }

        [StringLength(50)]
        public string? IPAddress { get; set; }

        public string? Status { get; set; }
        public DateTime? LoginTime { get; set; }
        public DateTime? LogoutTime { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class AuditLogResponseDto
    {
        public int LogId { get; set; } 
        public int? UserId { get; set; } 
        public string? Username { get; set; }
        public string? FullName { get; set; }
        public string? Role { get; set; }
        public string Action { get; set; } = string.Empty;
        public string? Details { get; set; }
        public string? IPAddress { get; set; }
        public string? Status { get; set; }
        public DateTime LogDate { get; set; }
        public DateTime? LoginTime { get; set; }
        public DateTime? LogoutTime { get; set; }
    }
}

