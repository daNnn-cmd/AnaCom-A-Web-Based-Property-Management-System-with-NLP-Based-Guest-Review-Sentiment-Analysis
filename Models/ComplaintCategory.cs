using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class ComplaintCategory
{
    public int CategoryId { get; set; }

    public string CategoryName { get; set; } = null!;

    public string? Description { get; set; }

    public virtual ICollection<ComplaintCategoryAssignment> ComplaintCategoryAssignments { get; set; } = new List<ComplaintCategoryAssignment>();

    public virtual ICollection<ReviewCategoryAssignment> ReviewCategoryAssignments { get; set; } = new List<ReviewCategoryAssignment>();
}

