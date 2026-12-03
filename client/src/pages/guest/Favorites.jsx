import { Heart } from 'lucide-react';
import { useFavorites } from '../../utils/favoritesContext';
import { hotels } from '../../data/mockData';
import { HotelCard } from '../../components/HotelCard';
import { Link } from 'react-router';

export function Favorites() {
  const { favorites } = useFavorites();

  const favoriteHotels = hotels.filter(hotel => favorites.includes(hotel.id));

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-8">
          <Heart className="w-8 h-8 text-red-500 fill-red-500" />
          <h1 className="text-3xl font-bold text-gray-900">My Favorites</h1>
        </div>

        {favoriteHotels.length > 0 ? (
          <>
            <p className="text-gray-600 mb-6">
              You have {favoriteHotels.length} favorite {favoriteHotels.length === 1 ? 'property' : 'properties'}
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {favoriteHotels.map(hotel => (
                <HotelCard key={hotel.id} hotel={hotel} />
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-16">
            <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">No favorites yet</h2>
            <p className="text-gray-600 mb-6">
              Start adding hotels to your favorites to see them here
            </p>
            <Link
              to="/hotels"
              className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Browse Hotels
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
