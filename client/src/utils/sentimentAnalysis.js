const positiveWords = [
  'amazing', 'excellent', 'wonderful', 'great', 'fantastic', 'perfect',
  'beautiful', 'stunning', 'lovely', 'clean', 'friendly', 'helpful',
  'comfortable', 'recommend', 'love', 'best', 'awesome', 'incredible',
  'exceptional', 'outstanding', 'superb', 'divine', 'paradise', 'immaculate',
  'good', 'nice', 'pleasant', 'super', 'satisfied', 'thank', 'thanks',
  // Tagalog / Filipino positive keywords
  'ganda', 'maganda', 'napaganda', 'linis', 'malinis', 'napakalinis',
  'mabait', 'masarap', 'ayos', 'maayos', 'panalo', 'sulit', 'salamat',
  'maasikaso', 'komportable', 'tahimik', 'aliwalas', 'presko', 'nagustuhan'
];

const negativeWords = [
  'terrible', 'awful', 'horrible', 'poor', 'bad', 'worst', 'dirty',
  'rude', 'disappointing', 'disappointed', 'noisy', 'broken', 'expensive',
  'overpriced', 'waste', 'never', 'avoid', 'unacceptable', 'disgusting',
  'filthy', 'unprofessional', 'unresponsive', 'complaint', 'smell', 'odor',
  // Tagalog / Filipino negative keywords
  'marumi', 'dumi', 'makalat', 'bastos', 'pangit', 'napakapangit',
  'mabaho', 'baho', 'sira', 'ingay', 'maingay', 'mahal', 'reklamo',
  'tagal', 'matagal', 'ipis', 'lamok', 'panget', 'ayaw', 'disente'
];

const intensifiers = ['sobrang', 'napaka', 'very', 'extremely', 'super', 'really', 'talaga', 'lubos'];

const issueCategories = {
  cleanliness: ['dirty', 'filthy', 'unclean', 'messy', 'stained', 'marumi', 'dumi', 'makalat', 'mabaho', 'ipis', 'baho'],
  service: ['rude', 'unprofessional', 'slow', 'wait', 'unresponsive', 'ignored', 'bastos', 'tagal', 'matagal'],
  maintenance: ['broken', 'not working', 'damaged', 'old', 'worn', 'sira', 'tulo', 'barado'],
  noise: ['noisy', 'loud', 'noise', 'disturbing', 'maingay', 'ingay'],
  value: ['overpriced', 'expensive', 'not worth', 'waste of money', 'mahal', 'sobrang mahal'],
};

export function analyzeSentiment(text) {
  const lowerText = text.toLowerCase();
  const words = lowerText.split(/[\s,.;!?]+/);

  let positiveScore = 0;
  let negativeScore = 0;
  const foundKeywords = [];
  const foundIssues = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const prevWord = i > 0 ? words[i - 1] : '';
    const isIntensified = intensifiers.includes(prevWord);
    const weight = isIntensified ? 2.0 : 1.0;

    if (positiveWords.includes(word)) {
      positiveScore += weight;
      if (!foundKeywords.includes(word)) {
        foundKeywords.push(isIntensified ? `${prevWord} ${word}` : word);
      }
    }
    if (negativeWords.includes(word)) {
      negativeScore += weight;
      if (!foundKeywords.includes(word)) {
        foundKeywords.push(isIntensified ? `${prevWord} ${word}` : word);
      }
    }
  }

  Object.entries(issueCategories).forEach(([category, keywords]) => {
    const hasIssue = keywords.some(keyword => lowerText.includes(keyword));
    if (hasIssue && negativeScore > 0) {
      foundIssues.push(category);
    }
  });

  const totalScore = positiveScore + negativeScore;
  let score = 0.5; // neutral default

  if (totalScore > 0) {
    score = positiveScore / totalScore;
    // Scale high positive or high negative for realistic confidence
    if (score > 0.8) score = Math.min(0.99, score + 0.1);
  }

  // Adjust score based on negation words
  if (lowerText.includes('not') || lowerText.includes("n't") || lowerText.includes('hindi')) {
    score = score * 0.5; // Reduce score if negation detected
  }

  // Determine sentiment category
  let sentiment;
  if (score >= 0.6) {
    sentiment = 'positive';
  } else if (score <= 0.4) {
    sentiment = 'negative';
  } else {
    sentiment = 'neutral';
  }

  return {
    sentiment,
    score,
    keywords: foundKeywords.slice(0, 5),
    issues: foundIssues.length > 0 ? foundIssues : undefined,
  };
}

export function generateSentimentAlert(review) {
  if (review.rating <= 2 || review.sentiment === 'negative') {
    return `🚨 Negative Review Alert: ${review.hotelName || 'Property'} received a ${review.rating}-star review. Immediate attention required.`;
  }
  return null;
}

export function calculateSentimentStats(reviews = []) {
  const total = reviews.length;
  const positive = reviews.filter(r => (r.sentiment || '').toLowerCase() === 'positive').length;
  const negative = reviews.filter(r => (r.sentiment || '').toLowerCase() === 'negative').length;
  const neutral = reviews.filter(r => (r.sentiment || '').toLowerCase() === 'neutral').length;

  return {
    total,
    positive,
    negative,
    neutral,
    positivePercentage: total > 0 ? Math.round((positive / total) * 100) : 0,
    negativePercentage: total > 0 ? Math.round((negative / total) * 100) : 0,
    neutralPercentage: total > 0 ? Math.round((neutral / total) * 100) : 0,
  };
}
