import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EmailList, EmailListItem } from '../src/components/dashboard/EmailList';

describe('EmailList Component', () => {
  const mockItems: EmailListItem[] = [
    {
      id: 'email-1',
      recipientEmail: 'alex@enterprise.org',
      subject: 'Partnership Growth',
      body: 'Hello Alex, let us connect.',
      status: 'SCHEDULED',
      scheduledAt: new Date(Date.now() + 3600000).toISOString(),
    },
    {
      id: 'email-2',
      recipientEmail: 'sarah@techcorp.io',
      subject: 'Product Update',
      body: 'Hi Sarah, the new version is live.',
      status: 'SENT',
      scheduledAt: new Date().toISOString(),
      sentAt: new Date().toISOString(),
      etherealPreviewUrl: 'https://ethereal.email/preview/123',
    },
  ];

  it('renders scheduled email item with orange badge and recipient name', () => {
    render(
      <EmailList
        items={[mockItems[0]]}
        currentTab="scheduled"
        onSelectEmail={vi.fn()}
      />
    );

    expect(screen.getByText('To: alex')).toBeDefined();
    expect(screen.getByText('Partnership Growth')).toBeDefined();
  });

  it('renders sent email item with Sent badge', () => {
    render(
      <EmailList
        items={[mockItems[1]]}
        currentTab="sent"
        onSelectEmail={vi.fn()}
      />
    );

    expect(screen.getByText('To: sarah')).toBeDefined();
    expect(screen.getByText('Sent')).toBeDefined();
    expect(screen.getByText('Product Update')).toBeDefined();
  });

  it('triggers onSelectEmail callback when row is clicked', () => {
    const handleSelect = vi.fn();
    render(
      <EmailList
        items={mockItems}
        currentTab="scheduled"
        onSelectEmail={handleSelect}
      />
    );

    fireEvent.click(screen.getByText('Partnership Growth'));
    expect(handleSelect).toHaveBeenCalledWith(mockItems[0]);
  });

  it('renders empty state when no items are present', () => {
    render(
      <EmailList
        items={[]}
        currentTab="scheduled"
        onSelectEmail={vi.fn()}
      />
    );

    expect(screen.getByText('No scheduled emails found')).toBeDefined();
  });
});
