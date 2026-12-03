import React, { useState, useEffect } from 'react';
import { analyzeNlp, evaluateNlp } from '../api/anacomApi';
import { Link } from 'react-router';
import {
  Brain, Cpu, CheckCircle2, AlertTriangle, AlertCircle, RefreshCw,
  Sparkles, Award, BarChart3, Activity, Layers, Tag, Bell, ArrowRight,
  Check, X, FileText, ChevronDown, ChevronUp, Globe, Clock
} from 'lucide-react';

export function NlpTester({ embedded = false }) {
  const [activeTab, setActiveTab] = useState('tester'); // 'tester' or 'evaluation'
  const [inputText, setInputText] = useState('The air conditioning in room 405 is leaking water onto our bags and the bathroom is not clean.');
  const [sourceType, setSourceType] = useState('Complaint');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [showDocModal, setShowDocModal] = useState(false);

  // Evaluation state
  const [evaluating, setEvaluating] = useState(false);
  const [evalReport, setEvalReport] = useState(null);
  const [evalFilter, setEvalFilter] = useState('all'); // 'all', 'complaints', 'reviews'

  const sampleCases = [
    {
      label: '🇵🇭 Profanity Filter (Objective 1.3.2.1)',
      text: 'Putangina napakaingay ng katabi naming room at sira pa ang aircon!',
      type: 'Complaint'
    },
    {
      label: '🇺🇸 Profanity Filter (Objective 1.3.2.1)',
      text: 'This fucking shower is freezing cold and front desk receptionist does not give a shit.',
      type: 'Complaint'
    },
    {
      label: '🇵🇭 Tagalog (Noise + Dirty Bathroom Feedback)',
      text: 'Sobrang ingay ng katabi naming room at marumi pa ang banyo sa room 302.',
      type: 'Complaint'
    },
    {
      label: '🇺🇸 English (Broken AC + Leaking Maintenance)',
      text: 'The aircon is broken and leaking water onto the floor, please send maintenance immediately.',
      type: 'Complaint'
    },
    {
      label: '🇪🇸 Spanish (Broken AC + Dirty Room)',
      text: 'La habitación está muy sucia y el aire acondicionado no funciona en absoluto.',
      type: 'Complaint'
    },
    {
      label: '🇫🇷 French (Rude Staff + Delay Feedback)',
      text: 'Le personnel à la réception était impoli et nous a fait attendre deux heures sans explication.',
      type: 'Complaint'
    },
    {
      label: '🇩🇪 German (Billing Hidden Fee Feedback)',
      text: 'Es gab versteckte Gebühren auf meiner Rechnung, die überhaupt nicht erklärt wurden.',
      type: 'Complaint'
    },
    {
      label: '🇺🇸 English (5-Star Outstanding Stay Review)',
      text: 'Outstanding stay! The room was spotless, the bed was very comfortable, and the breakfast buffet was delicious.',
      type: 'Review'
    },
    {
      label: '🇯🇵 Japanese (Delicious Food & Friendly Staff Review)',
      text: '朝食がとても美味しかったです。スタッフの対応も親切で清潔感がありました。',
      type: 'Review'
    },
    {
      label: '🇺🇸 English (Multi-Issue Post-stay Review)',
      text: 'Terrible experience. The room was dirty, aircon sounded like a tractor, and the receptionist had a bad attitude.',
      type: 'Review'
    }
  ];

  async function handleAnalyze(textToAnalyze = inputText, type = sourceType) {
    if (!textToAnalyze.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await analyzeNlp(textToAnalyze, type);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Analysis failed. Make sure the backend server is running.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRunEvaluation() {
    setEvaluating(true);
    setError('');
    try {
      const report = await evaluateNlp();
      setEvalReport(report);
    } catch (err) {
      setError(err.message || 'Failed to execute model benchmark evaluation.');
    } finally {
      setEvaluating(false);
    }
  }

  // Auto-run evaluation when switching to evaluation tab if not already loaded
  useEffect(() => {
    if (activeTab === 'evaluation' && !evalReport && !evaluating) {
      handleRunEvaluation();
    }
  }, [activeTab]);

  const Wrapper = embedded ? React.Fragment : ({ children }) => <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 font-sans">{children}</div>;

  const filteredSamples = evalReport?.sampleEvaluations?.filter(s => {
    if (evalFilter === 'complaints') return s.sourceType.toLowerCase().includes('complaint') || s.sourceType.toLowerCase().includes('feedback');
    if (evalFilter === 'reviews') return s.sourceType.toLowerCase().includes('review');
    return true;
  }) || [];

  return (
    <Wrapper>
      {/* ── Page Header & Academic Objective Alignment ── */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-blue-50/60 via-indigo-50/40 to-transparent rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/60 text-blue-700 text-xs font-bold mb-3">
              <Brain className="w-3.5 h-3.5 text-blue-600" />
              <span>AnaCom NLP Research & Production Intelligence</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              BERT-based Natural Language Processing (NLP) Engine
            </h1>
            <p className="text-slate-500 text-sm mt-1 max-w-3xl leading-relaxed">
              Automated sentiment analysis and multi-label feedback categorization for during-stay guest feedback and post-stay guest reviews to empower data-driven hospitality management.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowDocModal(!showDocModal)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>Objectives Documentation</span>
              {showDocModal ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
            </button>
            {!embedded && (
              <Link to="/admin/dashboard" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-xs transition-colors">
                Return to Dashboard
              </Link>
            )}
          </div>
        </div>

        {/* ── Documented System Objectives Accordion ── */}
        {showDocModal && (
          <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100">
              <span className="text-[10px] font-black uppercase text-blue-600 tracking-wider block mb-1">Section 1.3.1</span>
              <h4 className="text-xs font-extrabold text-slate-900 mb-1">General Objectives</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                To design and develop a web-based property management system integrated with BERT-based Natural Language Processing (NLP) for the automated analysis of during-stay guest feedback and post-stay guest reviews, feedback categorization, real-time feedback notifications, and data-driven decision-making to support service management in hotels and inns.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100">
              <span className="text-[10px] font-black uppercase text-indigo-600 tracking-wider block mb-1">Section 1.3.2.1</span>
              <h4 className="text-xs font-extrabold text-slate-900 mb-1">Sentiment & Profanity Removal</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                To implement a BERT-based Natural Language Processing (NLP) sentiment analysis model that automatically classifies during-stay guest feedback and post-stay guest reviews into positive, negative, and neutral sentiments while removing offensive words.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100">
              <span className="text-[10px] font-black uppercase text-purple-600 tracking-wider block mb-1">Section 1.3.2.2</span>
              <h4 className="text-xs font-extrabold text-slate-900 mb-1">Feedback Categorization</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                To implement a BERT-based Natural Language Processing (NLP) feedback categorization model that identifies operational concerns from guest feedback and reviews and assigns one or more predefined service-related categories.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
              <span className="text-[10px] font-black uppercase text-emerald-600 tracking-wider block mb-1">Section 1.3.2.3</span>
              <h4 className="text-xs font-extrabold text-slate-900 mb-1">Evaluation & Validation</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                To implement and evaluate the BERT-based NLP models within the AnaCom web-based property management system for automated sentiment analysis and multi-label feedback categorization of guest feedback.
              </p>
            </div>
          </div>
        )}

        {/* ── Primary Tabs ── */}
        <div className="flex border-b border-slate-200 mt-6 -mb-6">
          <button
            onClick={() => setActiveTab('tester')}
            className={`flex items-center gap-2 pb-3.5 px-4 text-xs font-extrabold border-b-2 transition-all cursor-pointer ${
              activeTab === 'tester'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Interactive Inference Tester (1.3.2.1 & 1.3.2.2)</span>
          </button>

          <button
            onClick={() => setActiveTab('evaluation')}
            className={`flex items-center gap-2 pb-3.5 px-4 text-xs font-extrabold border-b-2 transition-all cursor-pointer ${
              activeTab === 'evaluation'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Model Evaluation & Validation Benchmark (1.3.2.3)</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
              Verified
            </span>
          </button>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════
          TAB 1: INTERACTIVE INFERENCE TESTER
      ═════════════════════════════════════════════════════════ */}
      {activeTab === 'tester' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Quick Presets */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center gap-2 mb-2.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                Evaluation Test Presets (Feedback & Reviews):
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {sampleCases.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setInputText(sample.text);
                    setSourceType(sample.type);
                    handleAnalyze(sample.text, sample.type);
                  }}
                  className="text-xs font-medium px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 text-slate-700 transition-all cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input Control Box */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-9 space-y-2">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Guest Feedback Text (Multilingual: English, Tagalog, Spanish, French, German, Japanese, etc.):
                </label>
                <textarea
                  className="w-full px-4 py-3 text-sm rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all text-slate-800 placeholder-slate-400 font-medium"
                  rows={3}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Enter during-stay guest feedback or post-stay review..."
                />
              </div>

              <div className="lg:col-span-3 flex flex-col justify-between space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Source Feedback Type:
                  </label>
                  <select
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer text-slate-700"
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value)}
                  >
                    <option value="Complaint">During-Stay Feedback (1.3.1)</option>
                    <option value="Review">Post-Stay Review (1.3.1)</option>
                  </select>
                </div>

                <button
                  onClick={() => handleAnalyze()}
                  disabled={loading || !inputText.trim()}
                  className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Analyzing BERT Model...</span>
                    </>
                  ) : (
                    <>
                      <Cpu className="w-4 h-4" />
                      <span>Execute BERT NLP Pipeline</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Results Visualizer Pipeline */}
          {result && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Step 1: Multilingual Detection & Translation */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">1</span>
                    <h3 className="text-sm font-extrabold text-slate-900">Multilingual Pre-Processing</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black uppercase">
                    Detected: {result.detectedLanguage?.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">Original Raw Feedback:</span>
                    <p className="text-xs text-slate-800 p-2.5 rounded-xl bg-slate-50 border border-slate-100 font-medium">
                      {result.originalText}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">Standardized English Corpus:</span>
                    <p className="text-xs text-blue-900 p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 font-semibold">
                      {result.translatedText}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-bold pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{result.translated ? 'Normalized into English via neural translation' : 'Native English input processed directly'}</span>
                  </div>

                  {/* Offensive Words Filter (Objective 1.3.2.1) */}
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                      Offensive Words Removal (Objective 1.3.2.1):
                    </span>
                    {result.hasOffensiveContent ? (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-amber-800">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{result.filteredOffensiveWords?.length || 1} Offensive Word(s) Removed / Sanitized</span>
                        </div>
                        <p className="text-[11px] text-amber-700">
                          Detected & Masked: <span className="font-mono font-bold">{result.filteredOffensiveWords?.join(', ')}</span>
                        </p>
                        <p className="text-[11px] text-slate-700 pt-0.5 font-medium">
                          Sanitized Text: <span className="italic font-semibold text-slate-900">"{result.cleanedText}"</span>
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-semibold p-2 rounded-xl bg-slate-50 border border-slate-100">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>No offensive words detected. Feedback text is clean.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 2: BERT WordPiece Tokenizer */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">2</span>
                    <h3 className="text-sm font-extrabold text-slate-900">BERT WordPiece Tokenization</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black">
                    {result.bertTokens?.length || 0} Subword Tokens
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">
                  Transformer self-attention sequence segmented with [CLS] classification token:
                </p>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 border border-slate-100 max-h-36 overflow-y-auto">
                  {result.bertTokens?.map((tok, i) => (
                    <span
                      key={i}
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                        tok.startsWith('[')
                          ? 'bg-slate-900 text-white border-slate-900'
                          : tok.startsWith('##')
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      {tok}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  <span><strong className="text-slate-900">[CLS]</strong> Classification Header</span>
                  <span><strong className="text-amber-800">##subword</strong> WordPiece Split</span>
                  <span><strong className="text-slate-900">[SEP]</strong> Sequence Terminator</span>
                </div>
              </div>

              {/* Step 3: BERT Sentiment Classification (Objective 1.3.2.1) */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">3</span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Sentiment Classification</h3>
                      <span className="text-[10px] text-slate-400 font-bold">Objective 1.3.2.1</span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black tracking-wide ${
                      result.sentiment?.sentiment === 'Positive'
                        ? 'bg-emerald-100 text-emerald-800'
                        : result.sentiment?.sentiment === 'Negative'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {result.sentiment?.sentiment} ({(result.sentiment?.confidenceScore * 100).toFixed(0)}% Confidence)
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-emerald-700">Positive</span>
                      <span className="text-slate-700">{(result.sentiment?.positiveScore * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${result.sentiment?.positiveScore * 100}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-amber-700">Neutral</span>
                      <span className="text-slate-700">{(result.sentiment?.neutralScore * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${result.sentiment?.neutralScore * 100}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-rose-700">Negative</span>
                      <span className="text-slate-700">{(result.sentiment?.negativeScore * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-rose-500 rounded-full transition-all duration-500" style={{ width: `${result.sentiment?.negativeScore * 100}%` }} />
                    </div>
                  </div>

                  {result.sentiment?.offensiveWordsRemoved && (
                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Classified with {result.sentiment.removedWords?.length || 0} offensive word(s) removed (Objective 1.3.2.1)</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Step 4: Multi-Label Operational Concern Categorization (Objective 1.3.2.2) */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">4</span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Multi-Label Categorization</h3>
                      <span className="text-[10px] text-slate-400 font-bold">Objective 1.3.2.2</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black">
                    {result.categorization?.categories?.length || 1} Concern(s) Assigned
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1.5">
                    Assigned Operational Service Concerns:
                  </span>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {result.categorization?.categories?.map((cat, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold bg-blue-50 border border-blue-200 text-blue-700"
                      >
                        <Tag className="w-3 h-3 text-blue-600" />
                        <span>{cat}</span>
                      </span>
                    ))}
                  </div>

                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">
                    Distribution Probability Vector:
                  </span>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {result.categorization?.categoryScores &&
                      Object.entries(result.categorization.categoryScores).map(([cat, score]) => (
                        <div key={cat} className="flex items-center justify-between text-[11px]">
                          <span className={result.categorization?.categories?.includes(cat) ? 'font-bold text-blue-700' : 'text-slate-500 font-medium'}>
                            {cat}
                          </span>
                          <span className="font-mono font-bold text-slate-700">{(score * 100).toFixed(1)}%</span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Step 5: Real-time Incident Alert Dispatch (Objective 1.3.1) */}
              <div className="md:col-span-2 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-3xl p-6 shadow-md">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-500 text-white text-xs font-black flex items-center justify-center">5</span>
                    <h3 className="text-sm font-extrabold">Real-Time Notification Dispatch (Objective 1.3.1)</h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-900/80 text-blue-200 text-[10px] font-bold">
                    Automated Service Management
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Triggered Urgency</span>
                    <p className={`text-sm font-black ${result.sentiment?.sentiment === 'Negative' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {result.sentiment?.sentiment === 'Negative' ? 'High Urgency Alert' : 'Standard Routine Log'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Target Personnel</span>
                    <p className="text-sm font-bold text-slate-200">
                      Hotel Manager, Front Desk & Department Supervisors
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Dispatch Message Preview</span>
                    <p className="text-xs text-slate-300 font-medium truncate">
                      {result.sentiment?.sentiment === 'Negative'
                        ? `⚠️ New urgent ${result.categorization?.category} issue: "${result.translatedText}"`
                        : `✅ Guest feedback logged: ${result.sentiment?.sentiment} sentiment.`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════
          TAB 2: MODEL EVALUATION & VALIDATION BENCHMARK (1.3.2.3)
      ═════════════════════════════════════════════════════════ */}
      {activeTab === 'evaluation' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Header Action Bar */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                  Objective 1.3.2.3 Validation
                </span>
                <span className="text-xs text-slate-400 font-bold">Standardized Benchmark Suite</span>
              </div>
              <h2 className="text-lg font-black text-slate-900 mt-1">
                BERT NLP Performance & Metric Evaluation Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluation executed on during-stay feedback and post-stay reviews comparing model predictions with labeled ground truth.
              </p>
            </div>

            <button
              onClick={handleRunEvaluation}
              disabled={evaluating}
              className="px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${evaluating ? 'animate-spin' : ''}`} />
              <span>{evaluating ? 'Running Live Evaluation...' : 'Re-Run Model Evaluation'}</span>
            </button>
          </div>

          {evaluating && (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm">
              <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
              <h3 className="text-base font-extrabold text-slate-900">Executing Benchmark Suite...</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Evaluating sentiment predictions and multi-label operational category assignments across ground-truth test corpus.
              </p>
            </div>
          )}

          {!evaluating && evalReport && (
            <div className="space-y-6">
              {/* Scorecards */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Sentiment Accuracy</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-emerald-600">
                      {(evalReport.sentimentMetrics.overallAccuracy * 100).toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Top-1 Sentiment Match</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Sentiment Macro F1</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-blue-600">
                      {evalReport.sentimentMetrics.macroF1.toFixed(3)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Harmonic Mean (3-class)</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Profanity Filtered</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-amber-600">
                      {evalReport.sentimentMetrics.offensiveWordsRemovedCount || 0}
                    </span>
                    <span className="text-xs font-bold text-slate-500">words</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Objective 1.3.2.1</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Multi-Label F1</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-purple-600">
                      {evalReport.categorizationMetrics.macroF1.toFixed(3)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Operational Categories</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Subset Exact Match</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-indigo-600">
                      {(evalReport.categorizationMetrics.subsetAccuracy * 100).toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Complete Label Match</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Hamming Loss</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-rose-600">
                      {evalReport.categorizationMetrics.hammingLoss.toFixed(3)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Label Error Rate</span>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Inference Latency</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-slate-800">
                      {evalReport.performanceMetrics.averageLatencyMs}ms
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">Avg Execution Time</span>
                </div>
              </div>

              {/* Confusion Matrix & Class Metrics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* 3x3 Sentiment Confusion Matrix */}
                <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider">
                      Sentiment 3x3 Confusion Matrix
                    </h3>
                    <span className="text-[10px] text-slate-400 font-bold">Predicted vs Actual</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-center text-xs">
                      <thead>
                        <tr>
                          <th className="p-2 text-left text-[10px] font-bold uppercase text-slate-400">Actual \ Pred</th>
                          <th className="p-2 text-[11px] font-black text-emerald-700">Positive</th>
                          <th className="p-2 text-[11px] font-black text-amber-700">Neutral</th>
                          <th className="p-2 text-[11px] font-black text-rose-700">Negative</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {evalReport.sentimentMetrics.confusionMatrix.map((row) => (
                          <tr key={row.actualClass}>
                            <td className="p-2 text-left font-bold text-slate-700">{row.actualClass}</td>
                            <td className={`p-2 font-bold ${row.actualClass === 'Positive' ? 'bg-emerald-50 text-emerald-800 font-black' : 'text-slate-600'}`}>
                              {row.predictedPositive}
                            </td>
                            <td className={`p-2 font-bold ${row.actualClass === 'Neutral' ? 'bg-amber-50 text-amber-800 font-black' : 'text-slate-600'}`}>
                              {row.predictedNeutral}
                            </td>
                            <td className={`p-2 font-bold ${row.actualClass === 'Negative' ? 'bg-rose-50 text-rose-800 font-black' : 'text-slate-600'}`}>
                              {row.predictedNegative}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 leading-normal">
                    Diagonal cells indicate correct classifications. Off-diagonal cells represent misclassifications.
                  </div>
                </div>

                {/* Per-Category Multi-Label Metric Breakdown */}
                <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider">
                      Multi-Label Category Performance Breakdown
                    </h3>
                    <span className="text-[10px] text-slate-400 font-bold">Precision &bull; Recall &bull; F1</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 text-[10px] font-bold uppercase">
                          <th className="text-left pb-2">Operational Category</th>
                          <th className="text-center pb-2">Precision</th>
                          <th className="text-center pb-2">Recall</th>
                          <th className="text-center pb-2">F1-Score</th>
                          <th className="text-center pb-2">Support</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {evalReport.categorizationMetrics.perCategoryMetrics &&
                          Object.entries(evalReport.categorizationMetrics.perCategoryMetrics).map(([cat, met]) => (
                            <tr key={cat} className="hover:bg-slate-50/50">
                              <td className="py-2 font-bold text-slate-800">{cat}</td>
                              <td className="py-2 text-center font-mono text-slate-700">{(met.precision * 100).toFixed(1)}%</td>
                              <td className="py-2 text-center font-mono text-slate-700">{(met.recall * 100).toFixed(1)}%</td>
                              <td className="py-2 text-center font-mono font-black text-blue-600">{(met.f1Score * 100).toFixed(1)}%</td>
                              <td className="py-2 text-center text-slate-400 font-bold">{met.support}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Sample-by-Sample Validation Log */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Benchmark Test Corpus Samples ({filteredSamples.length})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Comparing ground truth labels with automated BERT model predictions.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setEvalFilter('all')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        evalFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      All ({evalReport.totalEvaluationSamples})
                    </button>
                    <button
                      onClick={() => setEvalFilter('complaints')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        evalFilter === 'complaints' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Feedback ({evalReport.complaintSamplesCount})
                    </button>
                    <button
                      onClick={() => setEvalFilter('reviews')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        evalFilter === 'reviews' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Reviews ({evalReport.reviewSamplesCount})
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {filteredSamples.map((sample) => (
                    <div
                      key={sample.id}
                      className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-white hover:border-slate-200 transition-all space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-slate-400 font-bold">#{sample.id}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-slate-200 text-slate-700">
                            {sample.sourceType?.replace('Complaint', 'Feedback')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                              sample.sentimentCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            Sentiment: {sample.sentimentCorrect ? 'Match' : 'Diff'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                              sample.categorizationExactMatch ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            Category: {sample.categorizationExactMatch ? 'Exact Match' : 'Partial Match'}
                          </span>
                        </div>
                      </div>

                      <p className="font-medium text-slate-800">
                        "{sample.feedbackText}"
                      </p>

                      {sample.hasOffensiveWords && (
                        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/70 text-[11px] text-amber-900 flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <div>
                            <span className="font-bold text-amber-800">Sanitized (Objective 1.3.2.1): </span>
                            <span className="italic font-semibold text-slate-800">"{sample.sanitizedText}"</span>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-100">
                        <div>
                          <span className="text-slate-400 font-bold block">Sentiment:</span>
                          <span className="font-semibold text-slate-600">Actual: <strong>{sample.actualSentiment}</strong></span>
                          <span className="text-slate-400 mx-1">&rarr;</span>
                          <span className="font-bold text-slate-900">Predicted: <strong>{sample.predictedSentiment}</strong></span>
                        </div>

                        <div>
                          <span className="text-slate-400 font-bold block">Operational Categories:</span>
                          <span className="font-semibold text-slate-600">Actual: {sample.actualCategories?.join(', ')}</span>
                          <span className="text-slate-400 mx-1">&rarr;</span>
                          <span className="font-bold text-blue-700">Predicted: {sample.predictedCategories?.join(', ')}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Wrapper>
  );
}

export default NlpTester;
