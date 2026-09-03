'use client';

import React, { useState } from 'react';
import { Clock, Send, Archive, ChevronDown, LogOut, ExternalLink, MessageSquare } from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';

interface SidebarProps {
  currentTab: 'scheduled' | 'sent' | 'archived';
  onSelectTab: (tab: 'scheduled' | 'sent' | 'archived') => void;
  onOpenCompose: () => void;
  scheduledCount: number;
  sentCount: number;
  archivedCount: number;
  slackConnected: boolean;
  onConnectSlack: () => void;
  onDisconnectSlack: () => void;
}

export function Sidebar({
  currentTab,
  onSelectTab,
  onOpenCompose,
  scheduledCount,
  sentCount,
  archivedCount,
  slackConnected,
  onConnectSlack,
  onDisconnectSlack,
}: SidebarProps) {
  const { data: session } = useSession();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const userName = session?.user?.name || 'Oliver Brown';
  const userEmail = session?.user?.email || 'oliver.brown@domain.io';
  const userAvatar =
    session?.user?.image ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces';

  return (
    <aside className="w-64 shrink-0 h-screen flex flex-col bg-white border-r border-gray-100 px-4 py-5 select-none">
      {/* 1. Stylized ONB Logo matching Figma */}
      <div className="flex items-center gap-2 px-2 mb-6">
        <span className="font-black text-2xl tracking-tighter text-gray-950 font-mono">
          ONB
        </span>
      </div>

      {/* 2. User Profile Card matching Figma */}
      <div className="relative mb-6">
        <div
          onClick={() => setUserDropdownOpen(!userDropdownOpen)}
          className="flex items-center justify-between p-2 rounded-2xl bg-gray-50 hover:bg-gray-100/80 transition-colors cursor-pointer border border-gray-100"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* User Avatar */}
            <img
              src={userAvatar}
              alt={userName}
              className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-gray-900 truncate">
                {userName}
              </span>
              <span className="text-[11px] text-gray-500 truncate">
                {userEmail}
              </span>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 ml-1" />
        </div>

        {/* User Dropdown Menu */}
        {userDropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl border border-gray-100 shadow-lg py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
            {/* Slack Connection Status */}
            <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
                <span className="text-gray-700">Slack Alerts</span>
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

            {/* Live Queue Monitor link */}
            <a
              href="http://localhost:5000/admin/queues"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
              <span>Bull-Board Monitor</span>
            </a>

            {/* Sign Out Action */}
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-3.5 h-3.5 text-red-500" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. Compose Primary Button matching Figma pill with green border */}
      <button
        onClick={onOpenCompose}
        className="w-full py-2.5 px-4 mb-6 rounded-full border border-[#00A854] text-[#00A854] hover:bg-[#E8F5E9]/50 active:scale-[0.99] transition-all text-sm font-medium flex items-center justify-center cursor-pointer"
      >
        Compose
      </button>

      {/* 4. CORE Section Header */}
      <div className="px-3 mb-2">
        <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
          CORE
        </span>
      </div>

      {/* 5. Navigation Menu Tabs */}
      <nav className="flex flex-col gap-1">
        {/* Scheduled Tab */}
        <button
          onClick={() => onSelectTab('scheduled')}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            currentTab === 'scheduled'
              ? 'bg-[#E8F5E9] text-gray-900 font-semibold'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-gray-600" />
            <span>Scheduled</span>
          </div>
          <span className="text-[11px] text-gray-500 font-normal">
            {scheduledCount}
          </span>
        </button>

        {/* Sent Tab */}
        <button
          onClick={() => onSelectTab('sent')}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            currentTab === 'sent'
              ? 'bg-[#E8F5E9] text-gray-900 font-semibold'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Send className="w-4 h-4 text-gray-600" />
            <span>Sent</span>
          </div>
          <span className="text-[11px] text-gray-500 font-normal">
            {sentCount}
          </span>
        </button>

        {/* Archived Tab */}
        <button
          onClick={() => onSelectTab('archived')}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            currentTab === 'archived'
              ? 'bg-[#E8F5E9] text-gray-900 font-semibold'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Archive className="w-4 h-4 text-gray-600" />
            <span>Archived</span>
          </div>
          <span className="text-[11px] text-gray-500 font-normal">
            {archivedCount}
          </span>
        </button>
      </nav>
    </aside>
  );
}
