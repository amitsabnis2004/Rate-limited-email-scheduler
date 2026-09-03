'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { SearchBar } from '../components/dashboard/SearchBar';
import { EmailList, EmailListItem } from '../components/dashboard/EmailList';
import { ComposeModal } from '../components/compose/ComposeModal';
import { EmailPreview } from '../components/dashboard/EmailPreview';
import api from '../lib/api';
import { useSession } from 'next-auth/react';

export default function DashboardPage() {
  const { data: session } = useSession();

  const [currentTab, setCurrentTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [viewMode, setViewMode] = useState<'list' | 'compose' | 'preview'>('list');
  const [selectedEmail, setSelectedEmail] = useState<EmailListItem | null>(null);

  const [scheduledEmails, setScheduledEmails] = useState<EmailListItem[]>([]);
  const [sentEmails, setSentEmails] = useState<EmailListItem[]>([]);
  const [searchResults, setSearchResults] = useState<EmailListItem[] | null>(null);

  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [slackConnected, setSlackConnected] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Fetch emails from backend
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [scheduledRes, sentRes, slackRes] = await Promise.allSettled([
        api.get('/emails/scheduled?limit=50'),
        api.get('/emails/sent?limit=50'),
        api.get('/slack/status'),
      ]);

      if (scheduledRes.status === 'fulfilled' && scheduledRes.value.data.success) {
        setScheduledEmails(scheduledRes.value.data.data);
      }
      if (sentRes.status === 'fulfilled' && sentRes.value.data.success) {
        setSentEmails(sentRes.value.data.data);
      }
      if (slackRes.status === 'fulfilled' && slackRes.value.data.success) {
        setSlackConnected(slackRes.value.data.data.connected);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // Poll every 6 seconds for live worker updates
    const interval = setInterval(fetchData, 6000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Elasticsearch search handler
  const handleSearch = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }

    try {
      setSearchLoading(true);
      const res = await api.get(`/emails/search?q=${encodeURIComponent(trimmed)}&limit=50`);
      if (res.data.success) {
        setSearchResults(res.data.data);
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setSearchLoading(false);
    }
  }, []);

  // Handle scheduling submission
  const handleScheduleSubmit = async (payload: {
    senderEmail: string;
    subject: string;
    body: string;
    leads: string[];
    delayBetweenSendsSec: number;
    hourlyLimit: number;
    startTime?: string;
  }) => {
    const res = await api.post('/emails/schedule', payload);
    if (res.data.success) {
      showToast(`Successfully scheduled ${payload.leads.length} email(s)`);
      setViewMode('list');
      fetchData();
    }
  };

  // Slack connection trigger
  const handleConnectSlack = async () => {
    try {
      const res = await api.get('/slack/auth');
      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      showToast('Could not initiate Slack OAuth');
    }
  };

  const handleDisconnectSlack = async () => {
    try {
      await api.post('/slack/disconnect');
      setSlackConnected(false);
      showToast('Slack disconnected');
    } catch (err) {
      showToast('Failed disconnecting Slack');
    }
  };

  // Decide which list to show
  const currentList = searchResults !== null
    ? searchResults.filter((e) =>
        currentTab === 'scheduled'
          ? e.status === 'SCHEDULED' || e.status === 'RATE_LIMITED_RESCHEDULED'
          : e.status === 'SENT'
      )
    : currentTab === 'scheduled'
    ? scheduledEmails
    : sentEmails;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-medium shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-200">
          {toastMessage}
        </div>
      )}

      {/* Left Sidebar Navigation matching Figma */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          setViewMode('list');
          setSelectedEmail(null);
        }}
        onOpenCompose={() => setViewMode('compose')}
        scheduledCount={scheduledEmails.length}
        sentCount={sentEmails.length}
        slackConnected={slackConnected}
        onConnectSlack={handleConnectSlack}
        onDisconnectSlack={handleDisconnectSlack}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {viewMode === 'compose' ? (
          <ComposeModal
            onClose={() => setViewMode('list')}
            onSubmit={handleScheduleSubmit}
            defaultSender={session?.user?.email || undefined}
          />
        ) : viewMode === 'preview' && selectedEmail ? (
          <EmailPreview
            email={selectedEmail}
            onBack={() => setViewMode('list')}
            userAvatar={session?.user?.image || undefined}
          />
        ) : (
          /* List Mode (Scheduled or Sent) matching Figma homepage.png & sent.png */
          <div className="flex-1 flex flex-col h-screen overflow-y-auto">
            {/* Top Search & Filter Bar */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
              <SearchBar
                onSearch={handleSearch}
                onRefresh={fetchData}
                loading={loading || searchLoading}
              />
            </div>

            {/* Email Rows List */}
            <div className="flex-1 overflow-y-auto">
              <EmailList
                items={currentList}
                currentTab={currentTab}
                loading={loading}
                onSelectEmail={(email) => {
                  setSelectedEmail(email);
                  setViewMode('preview');
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
