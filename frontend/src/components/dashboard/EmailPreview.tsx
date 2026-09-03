'use client';

import React from 'react';
import {
  ArrowLeft,
  Star,
  Archive,
  Trash2,
  ExternalLink,
  ChevronDown,
  Paperclip,
} from 'lucide-react';
import { format } from 'date-fns';
import { EmailListItem } from './EmailList';

interface EmailPreviewProps {
  email: EmailListItem;
  onBack: () => void;
  userAvatar?: string;
}

export function EmailPreview({ email, onBack, userAvatar }: EmailPreviewProps) {
  const senderInitial = email.recipientEmail.charAt(0).toUpperCase();

  const formattedDate = (() => {
    try {
      const d = new Date(email.sentAt || email.scheduledAt);
      return format(d, 'MMM d, h:mm a');
    } catch {
      return email.scheduledAt;
    }
  })();

  return (
    <div className="flex-1 flex flex-col h-screen bg-white overflow-y-auto">
      {/* 1. Header matching Figma preview.png */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-full transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-gray-900 truncate">
            {email.subject}
          </h2>
        </div>

        {/* Right Top Action Icons */}
        <div className="flex items-center gap-3 shrink-0">
          <button title="Star" className="p-1.5 text-gray-400 hover:text-amber-500 transition-colors cursor-pointer">
            <Star className="w-4 h-4" />
          </button>
          <button title="Archive" className="p-1.5 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer">
            <Archive className="w-4 h-4" />
          </button>
          <button title="Delete" className="p-1.5 text-gray-400 hover:text-red-600 transition-colors cursor-pointer">
            <Trash2 className="w-4 h-4" />
          </button>
          <img
            src={
              userAvatar ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces'
            }
            alt="User"
            className="w-7 h-7 rounded-full object-cover border border-gray-200 ml-1"
          />
        </div>
      </header>

      {/* 2. Sender and Recipient Metadata */}
      <div className="px-8 py-6 max-w-4xl">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-start gap-3">
            {/* Green Circular Avatar with Initial matching Figma */}
            <div className="w-10 h-10 rounded-full bg-[#00A854] text-white font-semibold flex items-center justify-center text-sm shrink-0">
              {senderInitial}
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs text-gray-900">
                  {email.recipientEmail.split('@')[0]}
                </span>
                <span className="text-xs text-gray-400 font-normal">
                  &lt;{email.recipientEmail}&gt;
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-gray-500 mt-0.5">
                <span>to me</span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-gray-400 shrink-0">
            <span>{formattedDate}</span>
            {email.etherealPreviewUrl && (
              <a
                href={email.etherealPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium transition-colors"
              >
                <span>Ethereal Preview</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        {/* 3. Formatted Message Body Canvas */}
        <div className="text-xs text-gray-800 leading-relaxed space-y-4 whitespace-pre-wrap font-sans">
          {email.body}
        </div>

        {/* 4. Mock Sample Attachment Cards matching Figma preview.png */}
        <div className="mt-10 pt-6 border-t border-gray-100">
          <h4 className="text-xs font-semibold text-gray-600 mb-3 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5" />
            <span>Attachments (2)</span>
          </h4>

          <div className="flex flex-wrap gap-4">
            {/* Card 1 */}
            <div className="w-56 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-xs flex flex-col">
              <div className="w-full h-28 bg-blue-900 relative overflow-hidden flex items-center justify-center">
                <img
                  src="https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?w=400&h=200&fit=crop"
                  alt="Tennis Coach"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2.5 flex flex-col">
                <span className="text-[11px] font-semibold text-gray-800 truncate">
                  Tennis_Coach_Profile.png
                </span>
                <span className="text-[10px] text-gray-400">1.2 MB</span>
              </div>
            </div>

            {/* Card 2 */}
            <div className="w-56 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-xs flex flex-col">
              <div className="w-full h-28 bg-blue-900 relative overflow-hidden flex items-center justify-center">
                <img
                  src="https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=400&h=200&fit=crop"
                  alt="Tennis Coach 2"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2.5 flex flex-col">
                <span className="text-[11px] font-semibold text-gray-800 truncate">
                  Tennis_Coach_Profile2.png
                </span>
                <span className="text-[10px] text-gray-400">1.2 MB</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
