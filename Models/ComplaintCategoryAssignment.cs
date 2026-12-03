using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class ComplaintCategoryAssignment
{
    public int ComplaintCategoryAssignmentId { get; set; }

    public int ComplaintId { get; set; }

    public int CategoryId { get; set; }

    public DateTime AssignedDate { get; set; }

    public virtual ComplaintCategory Category { get; set; } = null!;

    public virtual Complaint Complaint { get; set; } = null!;
}

