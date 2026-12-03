import { Link } from 'react-router';
import { Mail, Phone, MapPin } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-[#0B132B] text-slate-300 mt-auto border-t border-slate-800/90 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 lg:gap-12">
          {/* Brand & Description */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4 tracking-tight">AnaCom</h3>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              AI-powered hotel booking platform with intelligent sentiment analysis for better guest experiences.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 tracking-tight">Quick Links</h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link to="/hotels" className="text-slate-400 hover:text-white transition-colors">
                  Browse Hotels
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-slate-400 hover:text-white transition-colors">
                  Partner Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-slate-400 hover:text-white transition-colors">
                  Become a Partner
                </Link>
              </li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 tracking-tight">Support</h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link to="/feedback/submit" className="text-slate-400 hover:text-white transition-colors">
                  Help Center
                </Link>
              </li>
              <li>
                <a href="mailto:support@anacom.com" className="text-slate-400 hover:text-white transition-colors">
                  Contact Us
                </a>
              </li>
              <li>
                <a href="#privacy" className="text-slate-400 hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#terms" className="text-slate-400 hover:text-white transition-colors">
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 tracking-tight">Contact</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-3 text-slate-400">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <a href="mailto:support@anacom.com" className="hover:text-white transition-colors">
                  support@anacom.com
                </a>
              </li>
              <li className="flex items-center gap-3 text-slate-400">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span>+63 (82) 123-4567</span>
              </li>
              <li className="flex items-center gap-3 text-slate-400">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Davao City, Philippines</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider & Copyright */}
        <div className="border-t border-slate-800/80 mt-12 pt-8 text-center text-sm text-slate-400">
          <p>&copy; 2026 AnaCom. All rights reserved. Powered by AI Sentiment Analysis.</p>
        </div>
      </div>
    </footer>
  );
}
