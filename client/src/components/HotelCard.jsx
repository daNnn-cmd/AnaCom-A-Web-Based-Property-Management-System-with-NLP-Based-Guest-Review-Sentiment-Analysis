import { Link } from 'react-router';
import { MapPin, Star, Heart } from 'lucide-react';
import { useFavorites } from '../utils/favoritesContext';
import { toast } from 'sonner';

export function HotelCard({ hotel }) {
  const { isFavorite, addFavorite, removeFavorite } = useFavorites();
  const favorite = isFavorite(hotel.id);

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (favorite) {
      removeFavorite(hotel.id);
      toast.success('Removed from favorites');
    } else {
      addFavorite(hotel.id);
      toast.success('Added to favorites');
    }
  };

  return (
    <Link to={`/hotels/${hotel.id}`} className="group block bg-white rounded-[28px] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden border border-slate-100 flex flex-col h-full !no-underline no-underline !text-slate-900 text-slate-900">
      <div className="relative h-[280px] overflow-hidden m-2 rounded-[20px]">
        <img src={hotel.image} alt={hotel.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent opacity-80"></div>
        <div className="absolute top-4 right-4 bg-white px-4 py-1.5 rounded-full text-[11px] font-bold text-slate-800 shadow-sm uppercase tracking-widest">
          {hotel.type}
        </div>
        <button
          onClick={handleFavoriteClick}
          className="absolute top-4 left-4 bg-white p-2 rounded-full shadow-sm hover:scale-110 transition-transform flex items-center justify-center w-10 h-10"
        >
          <Heart 
            className={`w-5 h-5 ${favorite ? 'fill-red-500 text-red-500' : 'text-slate-600'}`}
          />
        </button>
        <div className="absolute bottom-4 left-4 flex items-center gap-3">
          <div className="flex items-center gap-1 bg-amber-500 text-white px-3 py-1.5 rounded-full text-sm font-bold shadow-md">
            <Star className="w-4 h-4 fill-current" />
            <span>{Number(hotel.rating) > 0 ? Number(hotel.rating).toFixed(1) : 'New'}</span>
          </div>
          <span className="text-sm font-semibold text-white drop-shadow-md">
            ({hotel.totalReviews || 0} {Number(hotel.totalReviews) === 1 ? 'review' : 'reviews'})
          </span>
        </div>
      </div>
      
      <div className="p-6 flex flex-col flex-1">
        <h3 className="text-2xl font-bold text-black !text-black group-hover:text-black mb-2 transition-colors" style={{ color: '#000000' }}>{hotel.name}</h3>
        
        <div className="flex items-center gap-2 text-slate-500 mb-5">
          <MapPin className="w-5 h-5 text-slate-400" />
          <span className="text-[15px] font-medium truncate">{hotel.location || hotel.address}, {hotel.city}</span>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {hotel.amenities.slice(0, 3).map((amenity, index) => (
            <span key={index} className="text-[13px] text-[#4A5568] px-4 py-1.5 rounded-xl border border-slate-100 font-semibold bg-white shadow-sm">
              {amenity}
            </span>
          ))}
          {hotel.amenities.length > 3 && (
            <span className="text-[13px] text-[#4A5568] px-3 py-1.5 rounded-xl border border-slate-100 font-semibold bg-white shadow-sm">
              +{hotel.amenities.length - 3}
            </span>
          )}
        </div>

        <div className="flex items-end justify-between border-t border-slate-100 pt-5 mt-auto">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">Starting from</span>
            <div className="flex items-baseline gap-1 text-slate-900">
              <span className="text-xl font-extrabold">₱</span>
              <span className="text-[28px] font-extrabold leading-none">{hotel.pricePerNight.toLocaleString()}</span>
              <span className="text-[15px] font-medium text-slate-500">/night</span>
            </div>
          </div>
          <div className="bg-sky-500 text-white p-3.5 rounded-full hover:bg-sky-600 transition-colors shadow-lg shadow-sky-200">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </div>
        </div>
      </div>
    </Link>
  );
}
