import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import {
  Bed, Building, Zap, ShieldCheck, HeartHandshake, ArrowRight
} from 'lucide-react';
import { AIAnalysisPanel } from '../components/AIAnalysisPanel';
import { LoyaltyInfoPanel } from '../components/LoyaltyInfoPanel';
import { HotelCard } from '../components/HotelCard';
import { fetchHotels } from '../api/anacomApi';

export function Home() {
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [hotelsList, setHotelsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sampleReviewText, setSampleReviewText] = useState(
    'The oceanfront view was breathtaking and the concierge arranged our island tour in minutes. The bed was exceptionally comfortable and spotless!'
  );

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

  const filteredFeaturedStays = hotelsList.filter((h) => {
    if (h.isArchived) return false;
    if (propertyFilter === 'all') return true;
    if (propertyFilter === 'inn') return (h.type || '').toLowerCase() === 'inn';
    if (propertyFilter === 'hotel') return (h.type || '').toLowerCase() === 'hotel' || (h.type || '').toLowerCase() === 'resort';
    return (h.type || '').toLowerCase() === propertyFilter.toLowerCase();
  });

  return (
    <div className="min-h-screen bg-[#fafbfc] flex flex-col font-sans text-slate-800">

      {/* 1. Modern Hero Section */}
      <section className="relative w-full pt-6 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-[2.5rem] relative overflow-hidden shadow-2xl min-h-[480px] md:min-h-[540px] flex items-center justify-center">

          {/* Background Image & Ambient Gradients */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B132B]/95 via-[#0B132B]/55 to-[#0B132B]/25 z-10" />
          <img
            src="/images/hotels/marcopolo_exterior.jpg"
            alt="Marco Polo Davao - Premier Luxury Hotel"
            className="w-full h-full object-cover absolute inset-0 transform scale-105 transition-transform duration-1000"
          />

          {/* Glowing Horizon Arc Motif (Echoing the AnaCom Logo) */}
          <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[120%] h-48 bg-gradient-to-r from-transparent via-[#00e5ff]/25 to-transparent blur-3xl z-10 pointer-events-none" />

          {/* Hero Content */}
          <div className="relative z-20 text-center max-w-4xl px-4 sm:px-6 py-16 md:py-24">

            {/* Headline */}
            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold text-white tracking-tight leading-tight md:leading-[1.1] mb-5 drop-shadow-md">
              Discover Your Next <br />
              <span className="bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-transparent">
                Extraordinary Stay
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl font-normal text-slate-200 max-w-2xl mx-auto mb-6 leading-relaxed drop-shadow-sm">
              A web-based property management system for hotels and inns in Davao City, integrated with BERT-based NLP sentiment analysis, feedback categorization, and during-stay feedback management.
            </p>

            {/* Direct CTA Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link
                to="/hotels"
                className="inline-flex items-center gap-2 bg-[#0095ff] hover:bg-[#0082e6] text-white px-7 py-3 rounded-full font-bold text-sm shadow-lg shadow-sky-900/40 transition-all hover:scale-102 active:scale-98 no-underline"
              >
                <Bed className="w-4 h-4" />
                <span>Browse Hotels</span>
              </Link>
              <Link
                to="/hotels?type=inn"
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white px-7 py-3 rounded-full font-bold text-sm backdrop-blur-md border border-white/25 transition-all hover:scale-102 active:scale-98 no-underline"
              >
                <Building className="w-4 h-4" />
                <span>Explore Inns</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Value Proposition Strip / Core Strengths */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 flex items-center justify-center text-[#0095ff] mb-4">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-base mb-1">AI Sentiment Scoring</h3>
            <p className="text-slate-500 text-xs leading-relaxed">
              Every review is processed with BERT NLP to detect genuine guest satisfaction, cleanliness, and comfort.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500 mb-4">
              <Building className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-base mb-1">Property Management</h3>
            <p className="text-slate-500 text-xs leading-relaxed">
              Centralized web-based management for hotels and inns in Davao City — reservations, rooms, pricing, and guest accounts in one platform.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500 mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-base mb-1">Smart Issue Resolution</h3>
            <p className="text-slate-500 text-xs leading-relaxed">
              Direct guest feedback tracking system with automated escalation so hotel staff resolves issues swiftly.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500 mb-4">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-base mb-1">QR-Based Guest Feedback</h3>
            <p className="text-slate-500 text-xs leading-relaxed">
              Verified guests can scan a hotel-provided QR code to submit during-stay feedback directly from their mobile device.
            </p>
          </div>

        </div>
      </section>

      {/* 3. Featured Accommodations (Hotels & Inns) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <span className="text-[#0095ff] font-bold text-xs uppercase tracking-widest">Hand-Selected Stays</span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">Featured Hotels & Inns</h2>
            <p className="text-slate-500 text-sm mt-1">Top-rated properties verified by authentic guest sentiment scores.</p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-full self-start md:self-auto">
            {[
              { label: 'All Stays', value: 'all' },
              { label: 'Hotels', value: 'hotel' },
              { label: 'Inns', value: 'inn' },
            ].map((pill) => (
              <button
                key={pill.value}
                onClick={() => setPropertyFilter(pill.value)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${propertyFilter === pill.value
                  ? 'bg-white text-[#0095ff] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grid of properties */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredFeaturedStays.slice(0, 3).map((hotel) => (
            <HotelCard key={hotel.id} hotel={hotel} />
          ))}
        </div>

        {/* View All Button */}
        <div className="mt-12 text-center">
          <Link
            to={`/hotels?type=${propertyFilter === 'inn' ? 'inn' : propertyFilter === 'hotel' ? 'hotel' : 'all'}`}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-800 font-bold px-8 py-3 rounded-full border border-slate-200 shadow-sm hover:shadow transition-all text-sm group"
          >
            <span>Browse All {propertyFilter === 'inn' ? 'Inns' : propertyFilter === 'hotel' ? 'Hotels' : 'Properties'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-[#0095ff]" />
          </Link>
        </div>
      </section>



      {/* 4. AI Sentiment Engine Showcase (The AnaCom Difference) */}
      <section className="bg-slate-50 py-24 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-[#0095ff] font-bold text-xs uppercase tracking-widest">Intelligent Hospitality</span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight mt-1 mb-4">
              The AnaCom AI Sentiment Difference
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              We replace unreliable 5-star ratings with multi-aspect natural language processing. Test our sentiment analyzer below to see how guest feedback translates into actionable scores.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-10 items-start">

            {/* Interactive Live Sentiment Demo */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 border border-slate-100 relative overflow-hidden">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-[#0095ff] text-white flex items-center justify-center shadow-md shadow-sky-200">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Live AI Sentiment Scanner</h3>
                  <p className="text-xs text-slate-500">Try analyzing actual guest reviews</p>
                </div>
              </div>

              {/* Sample Preset Reviews */}
              <div className="mb-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Preset Reviews</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSampleReviewText('The oceanfront view was breathtaking and the concierge arranged our island tour in minutes. The bed was exceptionally comfortable and spotless!')}
                    className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-[#0095ff] text-slate-700 font-medium transition-colors"
                  >
                    Positive Example
                  </button>
                  <button
                    type="button"
                    onClick={() => setSampleReviewText('The breakfast buffet was good, but the air conditioning made loud noises at midnight and room service took over an hour to arrive.')}
                    className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-700 font-medium transition-colors"
                  >
                    Mixed Example
                  </button>
                  <button
                    type="button"
                    onClick={() => setSampleReviewText('Terrible check-in experience. The keycard did not work and the staff seemed indifferent to our concerns.')}
                    className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 font-medium transition-colors"
                  >
                    Negative Example
                  </button>
                </div>
              </div>

              {/* Text Input */}
              <div className="mb-4">
                <textarea
                  value={sampleReviewText}
                  onChange={(e) => setSampleReviewText(e.target.value)}
                  rows={3}
                  className="w-full text-sm font-medium p-3 rounded-xl border border-slate-200 focus:border-[#0095ff] focus:ring-1 focus:ring-[#0095ff] outline-none"
                  placeholder="Type or paste any guest feedback..."
                />
              </div>

              {/* Dynamic Analysis Panel */}
              <div className="border border-slate-100 rounded-2xl p-1 bg-slate-50">
                <AIAnalysisPanel text={sampleReviewText} autoAnalyze={true} />
              </div>
            </div>

            {/* Loyalty & Guest Rewards Panel */}
            <div className="h-full flex flex-col justify-center">
              <LoyaltyInfoPanel />
            </div>

          </div>
        </div>
      </section>


    </div>
  );
}
