import React from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/Button';
import { Plus, Clock, CheckCircle2, Calendar } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-8 border-b border-slate-800">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Email Dispatch Console</h2>
            <p className="text-sm text-slate-400 mt-1">
              Production-grade job scheduler backed by BullMQ delayed queues, Redis, and Elasticsearch.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button variant="primary" className="flex items-center space-x-2">
              <Plus className="w-4 h-4" />
              <span>Compose New Email</span>
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex items-center space-x-2 border-b border-slate-800 pb-px">
          <button className="flex items-center space-x-2 px-4 py-2.5 text-sm font-medium border-b-2 border-indigo-500 text-indigo-400">
            <Clock className="w-4 h-4" />
            <span>Scheduled Emails</span>
            <span className="ml-1.5 px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              0
            </span>
          </button>
          <button className="flex items-center space-x-2 px-4 py-2.5 text-sm font-medium border-b-2 border-transparent text-slate-400 hover:text-slate-200 transition">
            <CheckCircle2 className="w-4 h-4" />
            <span>Sent Emails</span>
            <span className="ml-1.5 px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-800 text-slate-400">
              0
            </span>
          </button>
        </div>

        {/* Empty State / Table Container */}
        <div className="mt-8 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-400 mb-4 border border-slate-700/50">
            <Calendar className="w-6 h-6 text-indigo-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-200">No scheduled dispatches</h3>
          <p className="text-sm text-slate-400 max-w-sm mt-1 mb-6">
            Get started by scheduling your first cold outreach batch with custom send delays and hourly rate limits.
          </p>
          <Button variant="secondary" size="sm" className="flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>Schedule First Batch</span>
          </Button>
        </div>
      </main>
    </div>
  );
}
