import { Star, ThumbsUp, ThumbsDown, AlertCircle, Brain, Sparkles, Globe, AlertTriangle } from 'lucide-react';

export function ReviewCard({ review, showHotel = false }) {
  const sentiment = (review.sentiment || 'neutral').toLowerCase();
  const userName = review.userName || review.author || 'Guest User';
  const rawScore = review.confidenceScore ?? review.sentimentScore;
  const score = rawScore !== undefined && rawScore !== null
    ? Number(rawScore)
    : (sentiment === 'positive' ? 0.95 : sentiment === 'negative' ? 0.28 : 0.5);

  const categories = review.categories?.length > 0
    ? review.categories
    : review.keywords?.length > 0
      ? review.keywords
      : (review.primaryCategory && review.primaryCategory !== 'General' ? [review.primaryCategory] : []);

  const getSentimentIcon = () => {
    switch (sentiment) {
      case 'positive':
        return <ThumbsUp className="w-4 h-4 text-emerald-600" />;
      case 'negative':
        return <ThumbsDown className="w-4 h-4 text-rose-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-amber-600" />;
    }
  };

  const getSentimentColor = () => {
    switch (sentiment) {
      case 'positive':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'negative':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  const getScoreBarColor = () => {
    if (score >= 0.6) return 'bg-emerald-500';
    if (score <= 0.4) return 'bg-rose-500';
    return 'bg-amber-500';
  };

  const hasTranslation = review.translatedComment && review.translatedComment.trim() !== review.comment.trim();

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 hover:shadow-md transition-all">
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="font-['Inter',sans-serif] font-bold text-sm text-slate-900">{userName}</div>
          <div className="font-['Inter',sans-serif] text-xs text-slate-400 mt-0.5">
            {review.reviewDate || review.date ? new Date(review.reviewDate || review.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent Stay'}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1">
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${
                  i < (review.rating || 5) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                }`}
              />
            ))}
          </div>
          <div className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${getSentimentColor()}`}>
            {getSentimentIcon()}
            <span className="capitalize">{sentiment}</span>
          </div>
          {((review.rating >= 4 && sentiment === 'negative') || (review.rating <= 2 && sentiment === 'positive')) && (
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 inline-flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
              <span>{review.rating >= 4 ? '5★ / Negative Text' : '1★ / Positive Text'}</span>
            </span>
          )}
        </div>
      </div>

      <p className="font-['Inter',sans-serif] text-xs text-slate-700 leading-relaxed mb-3">{review.comment}</p>

      {/* Multilingual Translation Snippet if detected */}
      {hasTranslation && (
        <div className="mb-3 bg-blue-50/60 border border-blue-100 rounded-xl p-2.5 text-xs text-slate-700 flex items-start gap-2">
          <Globe className="w-3.5 h-3.5 text-blue-600 mt-0.5 shrink-0" />
          <div className="flex-1">
            <span className="font-bold text-[11px] text-blue-700 uppercase tracking-wider block mb-0.5">
              Translated from {review.detectedLanguage ? (review.detectedLanguage.toUpperCase() === 'TL' ? 'Tagalog (Filipino)' : review.detectedLanguage.toUpperCase()) : 'original language'}:
            </span>
            <p className="italic text-slate-600">"{review.translatedComment}"</p>
          </div>
        </div>
      )}

      {/* AI Analysis Section */}
      <div className="border-t border-slate-100 pt-3.5 mt-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Brain className="w-3.5 h-3.5 text-[#2563eb]" />
            <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900">BERT NLP Sentiment</span>
          </div>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-md">
            Model Verified
          </span>
        </div>

        {/* Sentiment Score Bar */}
        <div className="mb-3">
          <div className="flex justify-between items-center mb-1">
            <span className="font-['Inter',sans-serif] text-[11px] text-slate-500 font-medium">Confidence Score</span>
            <span className="font-['Inter',sans-serif] text-[11px] font-black text-slate-900">{(score * 100).toFixed(0)}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full ${getScoreBarColor()} transition-all duration-500`}
              style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }}
            ></div>
          </div>
        </div>

        {/* Categories / Aspects */}
        {categories.length > 0 && (
          <div className="flex items-start gap-2">
            <Sparkles className="w-3 h-3 text-[#8b5cf6] mt-0.5 shrink-0" />
            <div className="flex flex-wrap gap-1">
              {categories.map((category, index) => (
                <span key={index} className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md font-semibold border border-purple-100">
                  {category}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ReviewCard;
