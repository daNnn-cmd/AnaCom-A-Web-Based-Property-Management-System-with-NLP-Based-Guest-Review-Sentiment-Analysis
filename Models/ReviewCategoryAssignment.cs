using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class ReviewCategoryAssignment
{
    public int ReviewCategoryAssignmentId { get; set; }

    public int ReviewId { get; set; }

    public int CategoryId { get; set; }

    public DateTime AssignedDate { get; set; }

    public virtual ComplaintCategory Category { get; set; } = null!;

    public virtual Review Review { get; set; } = null!;
}

