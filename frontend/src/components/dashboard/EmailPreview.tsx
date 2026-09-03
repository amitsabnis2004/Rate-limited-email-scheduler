'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Star,
  Archive,
  ArchiveRestore,
  Trash2,
  ExternalLink,
  ChevronDown,
  Paperclip,
  LogOut,
  MessageSquare,
  X,
  Download,
} from 'lucide-react';
import { format } from 'date-fns';
import { EmailListItem } from './EmailList';
import { signOut, useSession } from 'next-auth/react';

interface EmailPreviewProps {
  email: EmailListItem;
  onBack: () => void;
  onArchive?: (id: string) => void;
  onDelete?: (id: string) => void;
  onToggleStar?: (id: string, starred: boolean) => void;
  isArchived?: boolean;
  userAvatar?: string;
  slackConnected?: boolean;
  onConnectSlack?: () => void;
  onDisconnectSlack?: () => void;
}

export function EmailPreview({
  email,
  onBack,
  onArchive,
  onDelete,
  onToggleStar,
  isArchived = false,
  userAvatar,
  slackConnected,
  onConnectSlack,
  onDisconnectSlack,
}: EmailPreviewProps) {
  const { data: session } = useSession();
  const [isStarred, setIsStarred] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  // Lightbox modal state for viewing attachments
  const [viewingAttachment, setViewingAttachment] = useState<{
    name: string;
    size: string;
    url: string;
  } | null>(null);

  // Toggle state for 'to me ∨' details dropdown
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const senderInitial = email.recipientEmail.charAt(0).toUpperCase();

  const formattedDate = (() => {
    try {
      const d = new Date(email.sentAt || email.scheduledAt);
      return format(d, 'MMM d, h:mm a');
    } catch {
      return email.scheduledAt;
    }
  })();

  const handleStarClick = () => {
    const nextStarred = !isStarred;
    setIsStarred(nextStarred);
    onToggleStar?.(email.id, nextStarred);
  };

  const handleArchiveClick = () => {
    if (onArchive) {
      onArchive(email.id);
    } else {
      onBack();
    }
  };

  const handleDeleteClick = () => {
    if (confirm('Are you sure you want to delete this email?')) {
      if (onDelete) {
        onDelete(email.id);
      } else {
        onBack();
      }
    }
  };

  const userName = session?.user?.name || 'Oliver Brown';
  const userEmail = session?.user?.email || 'oliver.brown@domain.io';
  const avatar =
    userAvatar ||
    session?.user?.image ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces';

  const mockAttachments = [
    {
      name: 'Tennis_Coach_Profile.png',
      size: '1.2 MB',
      url: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?w=1200&h=800&fit=crop',
    },
    {
      name: 'Tennis_Coach_Profile2.png',
      size: '1.2 MB',
      url: 'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=1200&h=800&fit=crop',
    },
  ];

  return (
    <div className="flex-1 flex flex-col h-screen bg-white overflow-y-auto relative">
      {/* 1. Top Header spanning completely across width */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0 w-full relative">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-full transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-bold text-gray-900 truncate">
            {email.subject}
          </h2>
        </div>

        {/* Right Top Action Icons */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Star Button (Functional toggle) */}
          <button
            title={isStarred ? 'Unstar' : 'Star'}
            onClick={handleStarClick}
            className="p-1.5 text-gray-400 hover:text-amber-500 transition-colors cursor-pointer"
          >
            <Star
              className={`w-4 h-4 transition-colors ${
                isStarred ? 'fill-amber-400 text-amber-400' : 'text-gray-400'
              }`}
            />
          </button>

          {/* Archive / Unarchive Button (Context-Aware) */}
          <button
            title={isArchived ? 'Unarchive (Restore email)' : 'Archive'}
            onClick={handleArchiveClick}
            className={`p-1.5 rounded-full transition-colors cursor-pointer flex items-center gap-1 ${
              isArchived
                ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
                : 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            {isArchived ? (
              <ArchiveRestore className="w-4 h-4 text-emerald-600" />
            ) : (
              <Archive className="w-4 h-4" />
            )}
          </button>

          {/* Delete Button (Functional) */}
          <button
            title="Delete email"
            onClick={handleDeleteClick}
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {/* User Profile Avatar with Dropdown Menu (Functional) */}
          <div className="relative ml-1">
            <button
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="rounded-full ring-2 ring-transparent hover:ring-emerald-500 transition-all cursor-pointer block"
            >
              <img
                src={avatar}
                alt={userName}
                className="w-7 h-7 rounded-full object-cover border border-gray-200"
              />
            </button>

            {/* Floating Profile Menu */}
            {profileDropdownOpen && (
              <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl border border-gray-100 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs select-none">
                <div className="px-3 py-2 border-b border-gray-100">
                  <p className="font-semibold text-gray-900 truncate">{userName}</p>
                  <p className="text-[11px] text-gray-500 truncate">{userEmail}</p>
                </div>

                {/* Slack Alerts */}
                <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-gray-700">
                    <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
                    <span>Slack Alerts</span>
                  </div>
                  {slackConnected ? (
                    <button
                      onClick={onDisconnectSlack}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : (
                    <button
                      onClick={onConnectSlack}
                      className="text-[11px] text-emerald-600 font-medium hover:underline cursor-pointer"
                    >
                      Connect
                    </button>
                  )}
                </div>

                {/* Queue Monitor Link */}
                <a
                  href="http://localhost:5000/admin/queues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-3 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                  <span>Bull-Board Monitor</span>
                </a>

                {/* Sign Out */}
                <button
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-500" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. Sender and Recipient Metadata */}
      <div className="w-full max-w-5xl mx-auto px-6 py-6">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-start gap-3.5">
            {/* Green Circular Avatar with Initial matching Figma */}
            <div className="w-11 h-11 rounded-full bg-[#00A854] text-white font-semibold flex items-center justify-center text-base shrink-0">
              {senderInitial}
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-gray-900">
                  {email.recipientEmail.split('@')[0]}
                </span>
                <span className="text-sm text-gray-400 font-normal">
                  &lt;{email.recipientEmail}&gt;
                </span>
              </div>
              <div className="relative mt-0.5">
                <button
                  type="button"
                  onClick={() => setDetailsExpanded(!detailsExpanded)}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 px-1.5 py-0.5 -ml-1 rounded transition-colors cursor-pointer select-none"
                >
                  <span>to me</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-150 ${
                      detailsExpanded ? 'rotate-180 text-gray-700' : ''
                    }`}
                  />
                </button>

                {/* Expanded Details Card */}
                {detailsExpanded && (
                  <div className="absolute top-full left-0 mt-1.5 w-80 bg-white rounded-xl border border-gray-100 shadow-xl p-3.5 z-40 animate-in fade-in zoom-in-95 text-xs select-none">
                    <div className="grid grid-cols-[65px_1fr] gap-y-1.5 text-xs">
                      <span className="text-gray-400 font-medium">from:</span>
                      <span className="text-gray-800 font-medium truncate">{userEmail}</span>

                      <span className="text-gray-400 font-medium">to:</span>
                      <span className="text-gray-800 truncate">{email.recipientEmail}</span>

                      <span className="text-gray-400 font-medium">date:</span>
                      <span className="text-gray-700">{formattedDate}</span>

                      <span className="text-gray-400 font-medium">subject:</span>
                      <span className="text-gray-800">{email.subject}</span>

                      <span className="text-gray-400 font-medium">status:</span>
                      <span className="text-emerald-700 font-medium flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        {email.status}
                      </span>

                      <span className="text-gray-400 font-medium">mailed-by:</span>
                      <span className="text-gray-500">ethereal.email (SMTP)</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-400 shrink-0">
            <span>{formattedDate}</span>
            {email.etherealPreviewUrl && (
              <a
                href={email.etherealPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium transition-colors"
              >
                <span>Ethereal Preview</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* 3. Formatted Message Body Canvas */}
        <div
          className="text-sm text-gray-800 leading-relaxed space-y-4 font-sans whitespace-pre-wrap"
          dangerouslySetInnerHTML={{ __html: email.body }}
        />

        {/* 4. Attachment Cards (Interactive click to preview) */}
        <div className="mt-10 pt-6 border-t border-gray-100">
          <h4 className="text-xs font-semibold text-gray-600 mb-3 flex items-center gap-1.5">
            <Paperclip className="w-4 h-4" />
            <span>Attachments (2) - Click to view</span>
          </h4>

          <div className="flex flex-wrap gap-4">
            {mockAttachments.map((att, idx) => (
              <div
                key={idx}
                onClick={() => setViewingAttachment(att)}
                className="w-64 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-xs flex flex-col cursor-pointer hover:shadow-md hover:border-emerald-300 transition-all group select-none"
              >
                <div className="w-full h-32 bg-gray-900 relative overflow-hidden flex items-center justify-center">
                  <img
                    src={att.url}
                    alt={att.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <span className="text-white text-xs font-medium bg-black/60 px-2.5 py-1 rounded-full">
                      View full size
                    </span>
                  </div>
                </div>
                <div className="p-3 flex flex-col bg-white">
                  <span className="text-xs font-semibold text-gray-800 truncate group-hover:text-emerald-700 transition-colors">
                    {att.name}
                  </span>
                  <span className="text-[11px] text-gray-400 mt-0.5">{att.size}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Attachment Preview Lightbox Modal */}
      {viewingAttachment && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setViewingAttachment(null)}
        >
          {/* Modal Header */}
          <div
            className="w-full max-w-4xl flex items-center justify-between text-white pb-3 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col">
              <span className="font-semibold text-sm">{viewingAttachment.name}</span>
              <span className="text-xs text-gray-400">{viewingAttachment.size}</span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={viewingAttachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Open / Download</span>
              </a>

              <button
                onClick={() => setViewingAttachment(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Centered Image Container */}
          <div
            className="max-w-4xl max-h-[82vh] overflow-hidden rounded-xl shadow-2xl bg-black/40 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={viewingAttachment.url}
              alt={viewingAttachment.name}
              className="max-w-full max-h-[82vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
