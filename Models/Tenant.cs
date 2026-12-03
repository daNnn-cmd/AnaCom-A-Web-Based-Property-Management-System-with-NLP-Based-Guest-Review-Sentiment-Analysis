using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Tenant
{
    public int TenantId { get; set; }

    public string TenantName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string? Phone { get; set; }

    public string Address { get; set; } = null!;

    public string Status { get; set; } = null!;

    public virtual ICollection<Hotel> Hotels { get; set; } = new List<Hotel>();

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}

