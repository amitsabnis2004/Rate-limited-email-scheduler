'use client';

import React from 'react';
import { Clock, Star, Archive } from 'lucide-react';
import { format } from 'date-fns';

export interface EmailListItem {
  id: string;
  recipientEmail: string;
  subject: string;
  body: string;
  status: 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'RATE_LIMITED_RESCHEDULED';
  scheduledAt: string;
  sentAt?: string | null;
  etherealPreviewUrl?: string | null;
}

interface EmailListProps {
  items: EmailListItem[];
  currentTab: 'scheduled' | 'sent' | 'archived';
  onSelectEmail: (email: EmailListItem) => void;
  starredIds?: Set<string>;
  onToggleStar?: (id: string, starred: boolean) => void;
  loading?: boolean;
}

export function EmailList({
  items,
  currentTab,
  onSelectEmail,
  starredIds = new Set(),
  onToggleStar,
  loading,
}: EmailListProps) {
  // Format scheduled time badge e.g. "Tue 9:15:12 AM" matching Figma
  const formatScheduledTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return format(d, 'EEE h:mm:ss a');
    } catch {
      return dateStr;
    }
  };

  const handleStarClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    onToggleStar?.(id, !starredIds.has(id));
  };

  if (loading && items.length === 0) {
    return (
      <div className="flex flex-col divide-y divide-gray-50 animate-pulse py-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 px-6 py-4">
            <div className="w-28 h-4 bg-gray-100 rounded-md"></div>
            <div className="w-24 h-5 bg-gray-100 rounded-full"></div>
            <div className="flex-1 h-4 bg-gray-100 rounded-md"></div>
            <div className="w-4 h-4 bg-gray-100 rounded-full"></div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center px-4">
        <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mb-3">
          {currentTab === 'archived' ? (
            <Archive className="w-6 h-6 text-gray-400" />
          ) : (
            <Clock className="w-6 h-6 text-gray-400" />
          )}
        </div>
        <h3 className="text-sm font-semibold text-gray-900 mb-1">
          No {currentTab} emails found
        </h3>
        <p className="text-xs text-gray-400 max-w-sm">
          {currentTab === 'scheduled'
            ? 'Click Compose to schedule your first batch of outbound emails.'
            : currentTab === 'sent'
            ? 'Emails will appear here once delivered by the BullMQ worker.'
            : 'Emails archived from the preview page will appear here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-gray-100/60">
      {items.map((item) => {
        const isStarred = starredIds.has(item.id);
        const recipientName = item.recipientEmail.split('@')[0];

        return (
          <div
            key={item.id}
            onClick={() => onSelectEmail(item)}
            className="group flex items-center gap-4 px-6 py-3.5 hover:bg-gray-50/70 transition-colors cursor-pointer text-xs select-none"
          >
            {/* 1. Recipient Name */}
            <div className="w-44 shrink-0 font-bold text-gray-900 truncate">
              To: {recipientName}
            </div>

            {/* 2. Semantic Status Badge matching Figma */}
            {currentTab === 'scheduled' ? (
              <div className="shrink-0 flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#FFF2E8] border border-[#FFD8BF] text-[#D46B08] text-[11px] font-medium">
                <Clock className="w-3 h-3 text-[#D46B08]" />
                <span>
                  {item.status === 'RATE_LIMITED_RESCHEDULED'
                    ? 'Rescheduled: ' + formatScheduledTime(item.scheduledAt)
                    : formatScheduledTime(item.scheduledAt)}
                </span>
              </div>
            ) : currentTab === 'sent' ? (
              <div className="shrink-0 flex items-center px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-medium">
                {item.status === 'FAILED' ? 'Failed' : 'Sent'}
              </div>
            ) : (
              <div className="shrink-0 flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-medium">
                Archived
              </div>
            )}

            {/* 3. Subject and Body Snippet */}
            <div className="flex-1 min-w-0 flex items-baseline gap-1 truncate">
              <span className="font-bold text-gray-900 shrink-0">
                {item.subject}
              </span>
              <span className="text-gray-400 truncate font-normal">
                - {item.body.replace(/<[^>]*>?/gm, '')}
              </span>
            </div>

            {/* 4. Star Action Icon */}
            <button
              type="button"
              title={isStarred ? 'Unstar' : 'Star'}
              onClick={(e) => handleStarClick(e, item.id)}
              className="shrink-0 p-1 text-gray-300 hover:text-amber-400 transition-colors cursor-pointer"
            >
              <Star
                className={`w-4 h-4 ${
                  isStarred
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-gray-300 group-hover:text-gray-400'
                }`}
              />
            </button>
          </div>
        );
      })}
    </div>
  );
}
