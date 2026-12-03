import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Search, SlidersHorizontal, Loader2 } from 'lucide-react';
import { fetchHotels } from '../../api/anacomApi';
import { HotelCard } from '../../components/HotelCard';

export function Hotels() {
  const [searchParams, setSearchParams] = useSearchParams();
  const typeParam = searchParams.get('type');
  const urlType = typeParam && typeParam !== 'all' ? typeParam : 'all';

  const [hotelsList, setHotelsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState(urlType);
  const [sortBy, setSortBy] = useState('rating');

  useEffect(() => {
    fetchHotels()
      .then((data) => {
        setHotelsList(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching database hotels:', err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const typeFromUrl = searchParams.get('type');
    if (typeFromUrl && typeFromUrl !== 'all') {
      setFilterType(typeFromUrl);
    } else {
      setFilterType('all');
    }
  }, [searchParams]);

  const filteredHotels = hotelsList
    .filter(hotel => {
      if (hotel.isArchived) return false;
      const q = searchTerm.toLowerCase();
      const matchesSearch = (hotel.name || '').toLowerCase().includes(q) ||
        (hotel.city || '').toLowerCase().includes(q) ||
        (hotel.location || hotel.address || '').toLowerCase().includes(q);

      let matchesType = true;
      if (filterType === 'hotel') {
        matchesType = (hotel.type || '').toLowerCase().includes('hotel') || 
                      (hotel.type || '').toLowerCase().includes('resort') || 
                      !(hotel.type || '').toLowerCase().includes('inn');
      } else if (filterType === 'inn') {
        matchesType = (hotel.type || '').toLowerCase().includes('inn');
      } else if (filterType !== 'all') {
        matchesType = hotel.type === filterType;
      }

      return matchesSearch && matchesType;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'rating':
          return b.rating - a.rating;
        case 'price-low':
          return a.pricePerNight - b.pricePerNight;
        case 'price-high':
          return b.pricePerNight - a.pricePerNight;
        default:
          return 0;
      }
    });

  const handleTypeChange = (newType) => {
    setFilterType(newType);
    if (newType === 'all') {
      searchParams.delete('type');
      setSearchParams(searchParams);
    } else {
      setSearchParams({ type: newType });
    }
  };

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Hero / Search Section with balanced spacing */}
      <div className="bg-gradient-to-br from-[#f3f7ff] to-[#fcfdff] pt-5 pb-3 md:pt-6 md:pb-3 border-b border-slate-100/80">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12">
          <h1 className="text-[28px] md:text-[36px] font-[900] text-[#0A1128] tracking-tight mb-1 font-sans leading-tight">Find Your Perfect Stay</h1>
          <p className="text-[15px] text-[#4A5568] mb-3 max-w-3xl font-medium">Discover hand-picked hotels and inns that suit your unique style and needs.</p>

          {/* Search Bar */}
          <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.04)] p-1 max-w-[760px] border border-slate-200/80">
            <div className="flex flex-col sm:flex-row gap-2 items-center">
              <div className="flex-1 flex items-center gap-3 px-4 py-2 rounded-xl w-full">
                <Search className="w-5 h-5 text-sky-500 shrink-0" />
                <input
                  type="text"
                  placeholder="Search destinations, hotels..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 bg-transparent outline-none text-[#0A1128] font-semibold text-base placeholder-slate-400"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 pt-3 pb-10">
        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3 mb-5">
          <div className="flex items-center justify-between flex-wrap gap-4 px-2">
            <div className="flex items-center gap-8 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-600">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <span className="font-bold text-slate-800 text-base">Filters</span>
              </div>

              <div className="w-px h-8 bg-slate-200 hidden sm:block"></div>

              <div className="flex items-center gap-4">
                <label className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Type</label>
                <select
                  value={filterType}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="px-6 py-2.5 border border-slate-200 rounded-full text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white hover:bg-slate-50 transition-colors appearance-none cursor-pointer min-w-[140px]"
                >
                  <option value="all">All Types</option>
                  <option value="hotel">Hotels</option>
                  <option value="inn">Inns</option>
                </select>
              </div>

              <div className="flex items-center gap-4">
                <label className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Sort by</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-6 py-2.5 border border-slate-200 rounded-full text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white hover:bg-slate-50 transition-colors appearance-none cursor-pointer min-w-[160px]"
                >
                  <option value="rating">Highest Rating</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                </select>
              </div>
            </div>

            <div className="text-sm font-bold text-sky-600 bg-sky-50 px-5 py-2.5 rounded-full border border-sky-100">
              {filteredHotels.length} properties found
            </div>
          </div>
        </div>

        {/* Hotels Grid */}
        {filteredHotels.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredHotels.map(hotel => (
              <HotelCard key={hotel.id} hotel={hotel} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-slate-50 rounded-[32px] border border-slate-100 shadow-sm">
            <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-900 mb-2">No properties found</h3>
            <p className="text-slate-500 font-medium">Try adjusting your filters or search criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
}
