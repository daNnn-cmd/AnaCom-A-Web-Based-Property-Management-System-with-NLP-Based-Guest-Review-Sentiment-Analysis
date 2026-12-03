import { Award, Gift, TrendingUp, Star } from 'lucide-react';
import { getTierInfo, getNextTierInfo, formatPoints, getProgressToNextTier } from '../utils/loyaltySystem';

export function LoyaltyCard({ points, tier, totalBookings, totalReviewsWritten }) {
  const tierInfo = getTierInfo(tier);
  const nextTierInfo = getNextTierInfo(points);
  const progress = getProgressToNextTier(points);

  return (
    <div className={`rounded-lg border-2 p-6 ${tierInfo.bgColor}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="text-4xl">{tierInfo.icon}</div>
          <div>
            <h3 className={`text-2xl font-bold ${tierInfo.color}`}>{tierInfo.name} Member</h3>
            <p className="text-sm text-gray-600">AnaCom Loyalty Rewards</p>
          </div>
        </div>
        <Award className={`w-10 h-10 ${tierInfo.color}`} />
      </div>

      {/* Points Display */}
      <div className="bg-white rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Total Points</span>
          <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
        </div>
        <p className="text-3xl font-bold text-gray-900">{formatPoints(points)}</p>
        {nextTierInfo && (
          <p className="text-sm text-gray-600 mt-1">
            {formatPoints(nextTierInfo.pointsNeeded)} more points to {getTierInfo(nextTierInfo.tier).name}
          </p>
        )}
      </div>

      {/* Progress Bar */}
      {nextTierInfo && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-gray-700">Progress to {getTierInfo(nextTierInfo.tier).name}</span>
            <span className="text-sm font-semibold text-gray-700">{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-blue-600 to-purple-600 h-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <Gift className="w-4 h-4 text-blue-600" />
            <span className="text-xs text-gray-600">Total Bookings</span>
          </div>
          <p className="text-xl font-bold text-gray-900">{totalBookings}</p>
        </div>
        <div className="bg-white rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-4 h-4 text-green-600" />
            <span className="text-xs text-gray-600">Reviews Written</span>
          </div>
          <p className="text-xl font-bold text-gray-900">{totalReviewsWritten}</p>
        </div>
      </div>

      {/* Benefits */}
      <div className="bg-white rounded-lg p-4">
        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
          <Gift className="w-5 h-5 text-purple-600" />
          Your Benefits
        </h4>
        <ul className="space-y-2">
          {tierInfo.benefits.map((benefit, index) => (
            <li key={index} className="flex items-start gap-2 text-sm text-gray-700">
              <span className="text-green-600 mt-0.5">✓</span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Discount Badge */}
      <div className="mt-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg p-3 text-center">
        <p className="text-sm font-semibold">Active Discount</p>
        <p className="text-2xl font-bold">{tierInfo.discountPercentage}% OFF</p>
        <p className="text-xs opacity-90">on all bookings</p>
      </div>
    </div>
  );
}
