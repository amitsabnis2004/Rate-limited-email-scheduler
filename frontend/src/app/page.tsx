'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { SearchBar, EmailFilterOption } from '../components/dashboard/SearchBar';
import { EmailList, EmailListItem } from '../components/dashboard/EmailList';
import { ComposeModal } from '../components/compose/ComposeModal';
import { EmailPreview } from '../components/dashboard/EmailPreview';
import { Pagination } from '../components/dashboard/Pagination';
import { apiClient as api } from '../lib/api';
import { useSession } from 'next-auth/react';

export default function DashboardPage() {
  const { data: session } = useSession();

  const [currentTab, setCurrentTab] = useState<'scheduled' | 'sent' | 'archived'>('scheduled');
  const [viewMode, setViewMode] = useState<'list' | 'compose' | 'preview'>('list');
  const [selectedEmail, setSelectedEmail] = useState<EmailListItem | null>(null);

  const [scheduledEmails, setScheduledEmails] = useState<EmailListItem[]>([]);
  const [sentEmails, setSentEmails] = useState<EmailListItem[]>([]);
  const [searchResults, setSearchResults] = useState<EmailListItem[] | null>(null);

  // Pagination states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Local interaction state for Archive, Star, and Filters
  const [archivedEmailIds, setArchivedEmailIds] = useState<Set<string>>(new Set());
  const [starredEmailIds, setStarredEmailIds] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<EmailFilterOption>('all');

  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [slackConnected, setSlackConnected] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch emails from backend
  // `silent` flag prevents setting loading=true on background interval refreshes,
  // avoiding visual flicker that confuses pagination state.
  const fetchData = useCallback(async (silent = false) => {
    // Build account-scoped query params from the active session
    const userId = (session?.user as any)?.id;
    const userEmail = session?.user?.email;
    const userParams = new URLSearchParams();
    if (userId) userParams.set('userId', userId);
    if (userEmail) userParams.set('userEmail', userEmail);
    const userQuery = userParams.toString() ? `&${userParams.toString()}` : '';

    try {
      if (!silent) setLoading(true);
      const [scheduledRes, sentRes, slackRes] = await Promise.allSettled([
        api.get(`/emails/scheduled?limit=100${userQuery}`),
        api.get(`/emails/sent?limit=100${userQuery}`),
        api.get(`/slack/status${userId ? `?userId=${userId}` : ''}`),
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
  }, [session]);

  const handleManualRefresh = async () => {
    await fetchData();
    showToast('Emails refreshed');
  };

  useEffect(() => {
    fetchData();
    // Background interval uses silent=true to avoid resetting loading state
    const interval = setInterval(() => fetchData(true), 6000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Elasticsearch search handler
  const handleSearch = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }

    const userId = (session?.user as any)?.id;
    const userEmail = session?.user?.email;
    const userParams = new URLSearchParams({ q: trimmed, limit: '100' });
    if (userId) userParams.set('userId', userId);
    if (userEmail) userParams.set('userEmail', userEmail);

    try {
      setSearchLoading(true);
      const res = await api.get(`/emails/search?${userParams.toString()}`);
      if (res.data.success) {
        setSearchResults(res.data.data);
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setSearchLoading(false);
    }
  }, [session]);

  // Stable onSearch callback: only reset page when user types an actual query
  const handleSearchWithPageReset = useCallback((q: string) => {
    if (q.trim()) {
      setCurrentPage(1);
    }
    handleSearch(q);
  }, [handleSearch]);

  // Stable onSelectFilter callback
  const handleSelectFilter = useCallback((f: EmailFilterOption) => {
    setCurrentPage(1);
    setActiveFilter(f);
  }, []);

  // Stable onPageChange callback
  const handlePageChange = useCallback((p: number) => {
    setCurrentPage(p);
  }, []);

  // Stable onPageSizeChange callback
  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setCurrentPage(1);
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

  // Delete email handler
  const handleDeleteEmail = async (id: string) => {
    try {
      await api.delete(`/emails/${id}`);
      setScheduledEmails((prev) => prev.filter((e) => e.id !== id));
      setSentEmails((prev) => prev.filter((e) => e.id !== id));
      if (searchResults) {
        setSearchResults((prev) => (prev ? prev.filter((e) => e.id !== id) : null));
      }
      showToast('Email deleted successfully');
      setViewMode('list');
      setSelectedEmail(null);
    } catch (err) {
      showToast('Failed to delete email');
    }
  };

  // Archive / Unarchive email handler
  const handleArchiveEmail = (id: string) => {
    setArchivedEmailIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        showToast('Email unarchived and restored');
      } else {
        next.add(id);
        showToast('Conversation archived');
      }
      return next;
    });
    setViewMode('list');
    setSelectedEmail(null);
  };

  // Toggle star handler
  const handleToggleStar = (id: string, starred: boolean) => {
    setStarredEmailIds((prev) => {
      const next = new Set(prev);
      if (starred) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  // Slack connection trigger
  const handleConnectSlack = async () => {
    try {
      const res = await api.get('/slack/auth');
      if (!res.data.success || !res.data.url) {
        showToast('Slack is not configured — please add credentials to the backend .env');
        return;
      }
      window.location.href = res.data.url;
    } catch (err) {
      showToast('Could not initiate Slack OAuth');
    }
  };

  const handleDisconnectSlack = async () => {
    try {
      const userId = (session?.user as any)?.id;
      const userEmail = session?.user?.email;
      await api.post('/slack/disconnect', { userId, userEmail });
      setSlackConnected(false);
      showToast('Slack disconnected');
    } catch (err) {
      showToast('Failed disconnecting Slack');
    }
  };

  // Aggregate all emails to calculate counts
  const allEmails = useMemo(() => {
    const map = new Map<string, EmailListItem>();
    scheduledEmails.forEach((e) => map.set(e.id, e));
    sentEmails.forEach((e) => map.set(e.id, e));
    return Array.from(map.values());
  }, [scheduledEmails, sentEmails]);

  // Full filtered list
  const currentList = useMemo(() => {
    let source: EmailListItem[] = [];

    if (searchResults !== null) {
      source = searchResults;
    } else if (currentTab === 'archived') {
      source = allEmails.filter((e) => archivedEmailIds.has(e.id));
    } else if (currentTab === 'scheduled') {
      source = scheduledEmails.filter((e) => !archivedEmailIds.has(e.id));
    } else {
      source = sentEmails.filter((e) => !archivedEmailIds.has(e.id));
    }

    // Apply Filter dropdown selection
    if (activeFilter === 'starred') {
      return source.filter((e) => starredEmailIds.has(e.id));
    }
    if (activeFilter === 'rescheduled') {
      return source.filter((e) => e.status === 'RATE_LIMITED_RESCHEDULED');
    }
    if (activeFilter === 'failed') {
      return source.filter((e) => e.status === 'FAILED');
    }

    return source;
  }, [searchResults, currentTab, allEmails, scheduledEmails, sentEmails, archivedEmailIds, activeFilter, starredEmailIds]);

  // Calculate pagination slice
  const totalCount = currentList.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return currentList.slice(start, start + pageSize);
  }, [currentList, currentPage, pageSize]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-medium shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-200">
          {toastMessage}
        </div>
      )}

      {viewMode === 'compose' ? (
        /* Full-Width Compose Page matching Figma compose.png (No Sidebar) */
        <ComposeModal
          onClose={() => setViewMode('list')}
          onSubmit={handleScheduleSubmit}
          defaultSender={session?.user?.email || undefined}
        />
      ) : viewMode === 'preview' && selectedEmail ? (
        /* Full-Width Preview Page matching Figma preview.png (No Sidebar) */
        <EmailPreview
          email={selectedEmail}
          onBack={() => setViewMode('list')}
          onDelete={handleDeleteEmail}
          onArchive={handleArchiveEmail}
          onToggleStar={handleToggleStar}
          isArchived={archivedEmailIds.has(selectedEmail.id)}
          userAvatar={session?.user?.image || undefined}
          slackConnected={slackConnected}
          onConnectSlack={handleConnectSlack}
          onDisconnectSlack={handleDisconnectSlack}
        />
      ) : (
        /* Dashboard List Views with Sidebar matching Figma homepage.png & sent.png */
        <>
          <Sidebar
            currentTab={currentTab}
            onSelectTab={(tab) => {
              setCurrentTab(tab);
              setCurrentPage(1);
              setViewMode('list');
              setSelectedEmail(null);
            }}
            onOpenCompose={() => setViewMode('compose')}
            scheduledCount={scheduledEmails.filter((e) => !archivedEmailIds.has(e.id)).length}
            sentCount={sentEmails.filter((e) => !archivedEmailIds.has(e.id)).length}
            archivedCount={archivedEmailIds.size}
            slackConnected={slackConnected}
            onConnectSlack={handleConnectSlack}
            onDisconnectSlack={handleDisconnectSlack}
          />

          <div className="flex-1 flex flex-col h-screen overflow-hidden">
            {/* Top Search, Filter, and Compact Pagination Bar */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0 gap-4">
              <SearchBar
                onSearch={handleSearchWithPageReset}
                onRefresh={handleManualRefresh}
                activeFilter={activeFilter}
                onSelectFilter={handleSelectFilter}
                loading={loading || searchLoading}
              />

              {/* Compact Top Bar Pagination (Gmail-style < >) */}
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                compact
              />
            </div>

            {/* Email Rows List */}
            <div className="flex-1 overflow-y-auto">
              <EmailList
                items={paginatedItems}
                currentTab={currentTab}
                starredIds={starredEmailIds}
                onToggleStar={handleToggleStar}
                loading={loading}
                onSelectEmail={(email) => {
                  setSelectedEmail(email);
                  setViewMode('preview');
                }}
              />
            </div>

            {/* Bottom Full Pagination Footer */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalCount}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </div>
        </>
      )}
    </div>
  );
}
