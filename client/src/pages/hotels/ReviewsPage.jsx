import React, { useState, useEffect } from 'react';
import { fetchReviews, submitReview, analyzeNlp } from '../../api/anacomApi';

export function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [guestName, setGuestName] = useState('Sarah Jenkins');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [nlpPreview, setNlpPreview] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadReviews();
  }, []);

  // Live NLP preview as user types
  useEffect(() => {
    if (!comment.trim() || comment.length < 8) {
      setNlpPreview(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await analyzeNlp(comment, 'Review');
        setNlpPreview(res);
      } catch (e) {
        console.warn('NLP preview error', e);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [comment]);

  async function loadReviews() {
    setLoading(true);
    try {
      const data = await fetchReviews();
      setReviews(data);
    } catch (err) {
      console.warn('Failed to load reviews', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!comment.trim()) return;

    setSubmitting(true);
    setMessage('');
    try {
      await submitReview({
        bookingId: 1,
        userId: 1,
        hotelId: 1,
        rating: rating,
        comment: comment,
        language: 'auto'
      });
      setMessage('Thank you! Your post-stay review was analyzed and recorded.');
      setComment('');
      setNlpPreview(null);
      await loadReviews();
    } catch (err) {
      setMessage('Error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const avgRating = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
    : '5.0';

  return (
    <div className="container py-5 font-sans min-vh-100">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center pb-4 mb-4 border-bottom">
        <div>
          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1 mb-2 fw-semibold">
            <i className="bi bi-star-fill text-warning me-1"></i> Post-Stay Intelligence
          </span>
          <h1 className="h2 fw-bold text-dark mb-1">Guest Reviews & Sentiment Center</h1>
          <p className="text-muted mb-0">Multilingual post-stay reviews analyzed by BERT Transformer models.</p>
        </div>
        <div className="mt-3 mt-md-0 d-flex align-items-center gap-3">
          <div className="bg-white p-3 rounded-4 shadow-sm border text-center">
            <span className="fs-7 text-muted text-uppercase d-block fw-bold">Overall Rating</span>
            <span className="h3 fw-bold text-dark mb-0">
              <i className="bi bi-star-fill text-warning me-1"></i> {avgRating} <span className="fs-6 text-muted">/ 5</span>
            </span>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Submit Review Form */}
        <div className="col-12 col-lg-5">
          <div className="card shadow-sm border-0 rounded-4 bg-white p-4">
            <h4 className="fw-bold text-dark mb-1">Leave a Post-Stay Review</h4>
            <p className="text-muted fs-7 mb-4">
              Share your feedback in any language. Our system automatically processes multilingual sentiment.
            </p>

            {message && (
              <div
                className={`alert rounded-3 mb-3 ${
                  message.startsWith('Error') ? 'alert-danger' : 'alert-success'
                }`}
              >
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold text-dark fs-7">Guest Name</label>
                <input
                  type="text"
                  className="form-control rounded-3"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  required
                />
              </div>

              {/* Star Rating Selection */}
              <div className="mb-3">
                <label className="form-label fw-semibold text-dark fs-7 d-block">Rating</label>
                <div className="d-flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="btn p-0 border-0 fs-2"
                      style={{ color: star <= rating ? '#ffc107' : '#e0e0e0', lineHeight: 1 }}
                    >
                      ★
                    </button>
                  ))}
                  <span className="ms-2 align-self-center fw-bold text-dark fs-6">{rating} / 5</span>
                </div>
              </div>

              {/* Comment Box */}
              <div className="mb-3">
                <label className="form-label fw-semibold text-dark fs-7">Your Review Comment</label>
                <textarea
                  className="form-control rounded-3"
                  rows="4"
                  placeholder="e.g. Excellent service, clean rooms and friendly staff! Or in Spanish: La comida estuvo deliciosa..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                ></textarea>
              </div>

              {/* Live NLP Preview */}
              {nlpPreview && (
                <div className="p-3 bg-light rounded-3 border mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-bold text-dark fs-7">
                      <i className="bi bi-robot text-primary me-1"></i> BERT Sentiment:
                    </span>
                    <span
                      className={`badge rounded-pill px-2.5 py-1 ${
                        nlpPreview.sentiment?.sentiment === 'Positive'
                          ? 'bg-success'
                          : nlpPreview.sentiment?.sentiment === 'Negative'
                          ? 'bg-danger'
                          : 'bg-secondary'
                      }`}
                    >
                      {nlpPreview.sentiment?.sentiment} ({(nlpPreview.sentiment?.confidenceScore * 100).toFixed(0)}%)
                    </span>
                  </div>
                  {nlpPreview.translated && (
                    <small className="text-primary d-block">
                      <i className="bi bi-translate me-1"></i> Translated: {nlpPreview.translatedText}
                    </small>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-100 rounded-pill py-2.5 fw-bold shadow-sm"
              >
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span> Analyzing & Saving...
                  </>
                ) : (
                  <>
                    <i className="bi bi-send-check-fill me-2"></i> Submit Review
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Reviews List */}
        <div className="col-12 col-lg-7">
          <div className="card shadow-sm border-0 rounded-4 bg-white p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h4 className="fw-bold text-dark mb-0">Verified Guest Reviews ({reviews.length})</h4>
              <button onClick={loadReviews} className="btn btn-sm btn-outline-secondary rounded-pill px-3">
                <i className="bi bi-arrow-clockwise me-1"></i> Refresh
              </button>
            </div>

            {loading ? (
              <div className="text-center py-4">
                <div className="spinner-border text-primary" role="status"></div>
                <p className="text-muted mt-2">Loading reviews...</p>
              </div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="bi bi-chat-square-text fs-1 d-block mb-2 text-muted"></i>
                No reviews yet. Be the first to leave a review!
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {reviews.map((r) => (
                  <div key={r.reviewId} className="p-3 bg-light rounded-3 border">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div>
                        <div className="text-warning fs-6">
                          {'★'.repeat(r.rating)}
                          {'☆'.repeat(5 - r.rating)}
                        </div>
                        <small className="text-muted">{new Date(r.reviewDate).toLocaleDateString()}</small>
                      </div>
                      <span
                        className={`badge rounded-pill px-2.5 py-1 fs-8 ${
                          r.sentiment === 'Positive'
                            ? 'bg-success'
                            : r.sentiment === 'Negative'
                            ? 'bg-danger'
                            : 'bg-secondary'
                        }`}
                      >
                        BERT: {r.sentiment || (r.rating >= 4 ? 'Positive' : 'Neutral')}
                      </span>
                    </div>
                    <p className="text-dark fw-medium mb-1">{r.comment}</p>
                    {r.translatedComment && (
                      <small className="text-primary d-block">
                        <i className="bi bi-translate me-1"></i> {r.translatedComment}
                      </small>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
