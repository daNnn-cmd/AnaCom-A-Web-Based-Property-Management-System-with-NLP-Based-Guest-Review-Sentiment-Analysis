using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class UserLoyalty
{
    public int LoyaltyId { get; set; }

    public int UserId { get; set; }

    public int TierId { get; set; }

    public int Points { get; set; }

    public virtual LoyaltyTier Tier { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}

