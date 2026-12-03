using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class LoyaltyTier
{
    public int TierId { get; set; }

    public string TierName { get; set; } = null!;

    public int MinPoints { get; set; }

    public decimal DiscountPercent { get; set; }

    public virtual ICollection<UserLoyalty> UserLoyalties { get; set; } = new List<UserLoyalty>();
}

