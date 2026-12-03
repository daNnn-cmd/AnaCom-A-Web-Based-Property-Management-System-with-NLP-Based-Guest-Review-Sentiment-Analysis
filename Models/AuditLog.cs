using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class AuditLog
{
    public int LogId { get; set; }
    public int? UserId { get; set; }
    public string? Username { get; set; }
    public string? Role { get; set; }
    public string Action { get; set; } = null!;
    public string? Details { get; set; }
    public string? Ipaddress { get; set; }
    public string? Status { get; set; }
    public DateTime LogDate { get; set; }
    public DateTime? LoginTime { get; set; }
    public DateTime? LogoutTime { get; set; }

    public virtual User? User { get; set; }
}
