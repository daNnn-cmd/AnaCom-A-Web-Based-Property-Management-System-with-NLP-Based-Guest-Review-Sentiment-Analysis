export const LOYALTY_TIERS = {
  bronze: {
    name: 'Bronze',
    minPoints: 0,
    color: 'text-orange-700',
    bgColor: 'bg-orange-50 border-orange-200',
    icon: '🥉',
    benefits: [
      'Standard booking access across Davao hotels',
      'Earn 10 loyalty points per ₱100 spent',
      'Free high-speed property WiFi access',
      '24/7 AI-assisted dispute & feedback triage',
    ],
    discountPercentage: 0,
  },
  silver: {
    name: 'Silver',
    minPoints: 500,
    color: 'text-gray-700',
    bgColor: 'bg-gray-50 border-gray-300',
    icon: '🥈',
    benefits: [
      '5% discount on bookings',
      '1.2x loyalty points multiplier on stays',
      'Priority customer support & check-in line',
      'Late check-out privilege (up to 1:00 PM)',
    ],
    discountPercentage: 5,
  },
  gold: {
    name: 'Gold',
    minPoints: 1500,
    color: 'text-yellow-700',
    bgColor: 'bg-yellow-50 border-yellow-300',
    icon: '🥇',
    benefits: [
      '10% discount on bookings',
      'Free room upgrades (subject to availability)',
      '1.5x loyalty points multiplier on stays',
      'Late checkout (up to 2:00 PM)',
      'Complimentary breakfast & fruit platter',
    ],
    discountPercentage: 10,
  },
  platinum: {
    name: 'Platinum',
    minPoints: 3000,
    color: 'text-purple-700',
    bgColor: 'bg-purple-50 border-purple-300',
    icon: '💎',
    benefits: [
      '15% discount on bookings',
      'Guaranteed room upgrades to next category',
      '2.0x double loyalty points multiplier',
      'Early check-in (11 AM) & Late checkout (4 PM)',
      'Daily complimentary gourmet breakfast for 2',
      'Dedicated AnaCom VIP concierge line',
    ],
    discountPercentage: 15,
  },
};

export const POINTS_EARNING = {
  perBooking: 100, // Base points per booking
  perDollarSpent: 0.1, // 10 points per ₱100 spent (1 point per ₱10)
  perReview: 50, // Points for writing a review
  detailedReviewBonus: 25, // Extra points for detailed reviews (>100 chars)
  photoReviewBonus: 25, // Extra points for reviews with photos
};

export function calculateLoyaltyTier(points) {
  if (points >= LOYALTY_TIERS.platinum.minPoints) return 'platinum';
  if (points >= LOYALTY_TIERS.gold.minPoints) return 'gold';
  if (points >= LOYALTY_TIERS.silver.minPoints) return 'silver';
  return 'bronze';
}

export function getTierInfo(tier) {
  return LOYALTY_TIERS[tier];
}

export function getNextTierInfo(currentPoints) {
  const currentTier = calculateLoyaltyTier(currentPoints);
  const tierOrder = ['bronze', 'silver', 'gold', 'platinum'];
  const currentIndex = tierOrder.indexOf(currentTier);

  if (currentIndex === tierOrder.length - 1) {
    return null;
  }

  const nextTier = tierOrder[currentIndex + 1];
  const pointsNeeded = LOYALTY_TIERS[nextTier].minPoints - currentPoints;

  return { tier: nextTier, pointsNeeded };
}

export function calculatePointsForBooking(totalPrice) {
  return POINTS_EARNING.perBooking + Math.floor(totalPrice * POINTS_EARNING.perDollarSpent);
}

export function calculatePointsForReview(reviewText, hasPhotos = false) {
  let points = POINTS_EARNING.perReview;
  if (reviewText.length > 100) {
    points += POINTS_EARNING.detailedReviewBonus;
  }
  if (hasPhotos) {
    points += POINTS_EARNING.photoReviewBonus;
  }
  return points;
}

export function calculateDiscount(totalPrice, tier) {
  const tierInfo = getTierInfo(tier);
  return totalPrice * (tierInfo.discountPercentage / 100);
}

export function formatPoints(points) {
  return points.toLocaleString();
}

export function getProgressToNextTier(currentPoints) {
  const nextTierInfo = getNextTierInfo(currentPoints);
  if (!nextTierInfo) return 100;

  const currentTier = calculateLoyaltyTier(currentPoints);
  const currentTierMin = LOYALTY_TIERS[currentTier].minPoints;
  const nextTierMin = LOYALTY_TIERS[nextTierInfo.tier].minPoints;

  const progress = ((currentPoints - currentTierMin) / (nextTierMin - currentTierMin)) * 100;
  return Math.min(Math.max(progress, 0), 100);
}
