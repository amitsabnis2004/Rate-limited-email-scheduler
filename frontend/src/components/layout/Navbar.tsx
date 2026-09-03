import React from 'react';
import { Mail, BarChart3, ExternalLink } from 'lucide-react';

export const Navbar: React.FC = () => {
  const bullBoardUrl = process.env.NEXT_PUBLIC_BULL_BOARD_URL || 'http://localhost:5000/admin/queues';

  return (
    <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-100 tracking-tight">ReachInbox</h1>
            <p className="text-xs text-slate-400">Email Scheduler Service</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <a
            href={bullBoardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-2 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition"
          >
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            <span>Queue Monitor</span>
            <ExternalLink className="w-3 h-3 text-slate-500" />
          </a>
        </div>
      </div>
    </header>
  );
};
