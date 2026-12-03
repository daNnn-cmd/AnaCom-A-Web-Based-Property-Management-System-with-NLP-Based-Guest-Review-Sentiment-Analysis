import { Award, Star, Gift, TrendingUp } from 'lucide-react';
import { POINTS_EARNING, LOYALTY_TIERS } from '../utils/loyaltySystem';

export function LoyaltyInfoPanel() {
  return (
    <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg border-2 border-purple-200 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-br from-purple-600 to-blue-600 rounded-lg flex items-center justify-center">
          <Award className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-gray-900">Loyalty Rewards Program</h3>
          <p className="text-sm text-gray-600">Earn points with every booking and review</p>
        </div>
      </div>

      {/* How to Earn Points */}
      <div className="bg-white rounded-lg p-6 mb-6">
        <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-green-600" />
          How to Earn Points
        </h4>
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
            <Gift className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-gray-900">Make a Booking</p>
              <p className="text-sm text-gray-600">
                Earn {POINTS_EARNING.perBooking} base points + {POINTS_EARNING.perDollarSpent} point per dollar spent
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg">
            <Star className="w-5 h-5 text-green-600 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-gray-900">Write a Review</p>
              <p className="text-sm text-gray-600">
                Earn {POINTS_EARNING.perReview} points for any review
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-lg">
            <Star className="w-5 h-5 text-purple-600 mt-0.5 fill-purple-600" />
            <div className="flex-1">
              <p className="font-semibold text-gray-900">Write Detailed Reviews</p>
              <p className="text-sm text-gray-600">
                Bonus +{POINTS_EARNING.detailedReviewBonus} points for reviews over 100 characters
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded-lg">
            <Star className="w-5 h-5 text-yellow-600 mt-0.5 fill-yellow-600" />
            <div className="flex-1">
              <p className="font-semibold text-gray-900">Add Photos</p>
              <p className="text-sm text-gray-600">
                Bonus +{POINTS_EARNING.photoReviewBonus} points for reviews with photos
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Membership Tiers */}
      <div className="bg-white rounded-lg p-6">
        <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Award className="w-5 h-5 text-purple-600" />
          Membership Tiers
        </h4>
        <div className="grid md:grid-cols-2 gap-4">
          {Object.entries(LOYALTY_TIERS).map(([key, tier]) => (
            <div key={key} className={`border-2 rounded-lg p-4 ${tier.bgColor}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{tier.icon}</span>
                <div>
                  <p className={`font-bold ${tier.color}`}>{tier.name}</p>
                  <p className="text-xs text-gray-600">{tier.minPoints}+ points</p>
                </div>
              </div>
              <div className="mt-3">
                <p className="text-lg font-bold text-gray-900 mb-1">
                  {tier.discountPercentage}% Discount
                </p>
                <ul className="space-y-1">
                  {tier.benefits.slice(0, 2).map((benefit, index) => (
                    <li key={index} className="text-xs text-gray-700 flex items-start gap-1">
                      <span className="text-green-600">✓</span>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
