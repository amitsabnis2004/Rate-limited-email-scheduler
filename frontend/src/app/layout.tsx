import type { Metadata } from 'next';
import './globals.css';
import { SessionProvider } from '../components/providers/SessionProvider';

export const metadata: Metadata = {
  title: 'ReachInbox Outbox - Email Scheduler',
  description: 'Production-grade Email Job Scheduler with BullMQ, Redis, Elasticsearch, and Slack Alerts',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full bg-white antialiased">
      <body className="h-full flex flex-col bg-white text-gray-900 selection:bg-emerald-100 selection:text-emerald-900">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
