'use client';

import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Paperclip,
  Clock,
  Upload,
  Undo2,
  Redo2,
  Type,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  ChevronsUpDown,
  ListOrdered,
  List,
  Indent,
  Outdent,
  Quote,
  Eraser,
  Strikethrough,
  X,
} from 'lucide-react';
import { SendLaterPopover } from './SendLaterPopover';
import { parseLeadsFile } from '../../lib/parseLeads';

interface ComposeModalProps {
  onClose: () => void;
  onSubmit: (data: {
    senderEmail: string;
    subject: string;
    body: string;
    leads: string[];
    delayBetweenSendsSec: number;
    hourlyLimit: number;
    startTime?: string;
  }) => Promise<void>;
  defaultSender?: string;
}

export function ComposeModal({ onClose, onSubmit, defaultSender }: ComposeModalProps) {
  const [senderEmail, setSenderEmail] = useState(defaultSender || 'oliver.brown@domain.io');
  const [leads, setLeads] = useState<string[]>([]);
  const [leadInput, setLeadInput] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [delayBetweenSendsSec, setDelayBetweenSendsSec] = useState<number>(2);
  const [hourlyLimit, setHourlyLimit] = useState<number>(100);
  const [scheduledStartTime, setScheduledStartTime] = useState<Date | null>(null);

  const [sendLaterOpen, setSendLaterOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Attached files state
  const [attachments, setAttachments] = useState<Array<{ name: string; size: string; preview?: string }>>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  // Handle lead file ingestion (CSV or TXT)
  const handleFileUpload = async (file: File) => {
    try {
      const parsed = await parseLeadsFile(file);
      if (parsed.length === 0) {
        setError('No valid email addresses detected in file.');
        return;
      }
      setLeads((prev) => Array.from(new Set([...prev, ...parsed])));
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed parsing lead file');
    }
  };

  // Add manually typed lead
  const handleAddManualLead = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const email = leadInput.trim().replace(/,$/, '');
      if (email && email.includes('@')) {
        setLeads((prev) => Array.from(new Set([...prev, email])));
        setLeadInput('');
      }
    }
  };

  // Handle attachment file selection
  const handleAttachmentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newAttachments = Array.from(files).map((f) => ({
      name: f.name,
      size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
      preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
    }));

    setAttachments((prev) => [...prev, ...newAttachments]);
  };

  const handleSend = async () => {
    // Combine typed input if not yet added
    let finalLeads = [...leads];
    if (leadInput.trim() && leadInput.includes('@')) {
      finalLeads.push(leadInput.trim());
    }

    if (finalLeads.length === 0) {
      setError('Please provide at least one recipient email address or upload a leads list.');
      return;
    }
    if (!subject.trim()) {
      setError('Please provide an email subject line.');
      return;
    }
    if (!body.trim()) {
      setError('Please provide email body text.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        senderEmail,
        subject,
        body,
        leads: finalLeads,
        delayBetweenSendsSec: Number(delayBetweenSendsSec) || 0,
        hourlyLimit: Number(hourlyLimit) || 100,
        startTime: scheduledStartTime ? scheduledStartTime.toISOString() : undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed scheduling email batch');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen bg-white overflow-y-auto">
      {/* 1. Header matching Figma compose.png */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-full transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-gray-900">Compose New Email</h2>
        </div>

        {/* Right Action Icons & Send Button */}
        <div className="relative flex items-center gap-3">
          {/* Attachment Paperclip */}
          <button
            type="button"
            title="Attach file"
            onClick={() => attachmentInputRef.current?.click()}
            className="relative p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-full transition-colors cursor-pointer"
          >
            <Paperclip className="w-4 h-4" />
            {attachments.length > 0 && (
              <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-emerald-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
                {attachments.length}
              </span>
            )}
          </button>
          <input
            ref={attachmentInputRef}
            type="file"
            multiple
            onChange={handleAttachmentSelect}
            className="hidden"
          />

          {/* Send Later Clock Icon */}
          <button
            type="button"
            title="Schedule send time"
            onClick={() => setSendLaterOpen(!sendLaterOpen)}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              scheduledStartTime
                ? 'text-emerald-600 bg-emerald-50'
                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
            }`}
          >
            <Clock className="w-4 h-4" />
          </button>

          {/* Send Later Popover Floating Component */}
          {sendLaterOpen && (
            <SendLaterPopover
              onClose={() => setSendLaterOpen(false)}
              onSelectTime={(date) => setScheduledStartTime(date)}
              selectedTime={scheduledStartTime}
            />
          )}

          {/* Send / Send Later Primary Action Button */}
          <button
            type="button"
            onClick={handleSend}
            disabled={submitting}
            className="px-6 py-1.5 rounded-full border border-[#00A854] text-[#00A854] hover:bg-[#E8F5E9] active:scale-[0.99] font-medium text-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Scheduling...' : scheduledStartTime ? 'Send Later' : 'Send'}
          </button>
        </div>
      </header>

      {/* Error alert if any */}
      {error && (
        <div className="mx-6 mt-3 p-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded-xl flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Form Fields Section */}
      <div className="flex flex-col px-8 py-5 max-w-4xl divide-y divide-gray-100">
        {/* From Field */}
        <div className="flex items-center py-2.5 text-xs">
          <span className="w-20 text-gray-500 font-medium">From</span>
          <div className="flex items-center gap-1.5 px-3 py-1 bg-gray-100/70 hover:bg-gray-100 rounded-lg text-gray-800 font-medium">
            <span>{senderEmail}</span>
            <input
              type="text"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              className="sr-only"
            />
          </div>
        </div>

        {/* To Field with Upload List action */}
        <div className="flex items-center justify-between py-2.5 text-xs gap-3">
          <div className="flex items-center gap-2 flex-1 flex-wrap min-w-0">
            <span className="w-20 text-gray-500 font-medium shrink-0">To</span>

            {/* Render Recipient Pills matching Figma multiplemail.png */}
            {leads.slice(0, 3).map((lead, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5E9] border border-[#C8E6C9] text-gray-800 text-[11px]"
              >
                {lead}
                <button
                  type="button"
                  onClick={() => setLeads(leads.filter((_, i) => i !== idx))}
                  className="hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {/* Overflow Counter Badge (+4) */}
            {leads.length > 3 && (
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                +{leads.length - 3}
              </span>
            )}

            {/* Inline input for typing email */}
            <input
              type="text"
              value={leadInput}
              onChange={(e) => setLeadInput(e.target.value)}
              onKeyDown={handleAddManualLead}
              placeholder={leads.length === 0 ? 'recipient@example.com' : 'Add another recipient...'}
              className="flex-1 min-w-[160px] py-1 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
            />
          </div>

          {/* Upload List Trigger Button */}
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 text-xs font-medium text-[#00A854] hover:text-[#008F47] px-2 py-1 rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload List</span>
            </button>
          </div>
        </div>

        {/* Subject Field */}
        <div className="flex items-center py-2.5 text-xs">
          <span className="w-20 text-gray-500 font-medium">Subject</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="flex-1 py-1 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
          />
        </div>

        {/* Rate & Delay Parameters matching Figma */}
        <div className="flex items-center gap-8 py-3 text-xs">
          {/* Delay between 2 emails */}
          <div className="flex items-center gap-2">
            <span className="text-gray-700 font-medium">Delay between 2 emails</span>
            <input
              type="number"
              min={0}
              value={delayBetweenSendsSec}
              onChange={(e) => setDelayBetweenSendsSec(Math.max(0, parseInt(e.target.value, 10) || 0))}
              placeholder="00"
              className="w-14 py-1.5 px-2 rounded-lg bg-gray-50 border border-gray-200 text-center text-xs font-mono text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>

          {/* Hourly Limit */}
          <div className="flex items-center gap-2">
            <span className="text-gray-700 font-medium">Hourly Limit</span>
            <input
              type="number"
              min={1}
              value={hourlyLimit}
              onChange={(e) => setHourlyLimit(Math.max(1, parseInt(e.target.value, 10) || 1))}
              placeholder="00"
              className="w-14 py-1.5 px-2 rounded-lg bg-gray-50 border border-gray-200 text-center text-xs font-mono text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* 3. Rich Text Editing Canvas & Toolbar matching Figma */}
      <div className="flex-1 flex flex-col px-8 pb-8 max-w-4xl">
        {/* Formatting Toolbar */}
        <div className="flex items-center gap-1.5 py-2 px-3 bg-gray-50/80 rounded-xl border border-gray-100 mb-3 text-gray-500">
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Undo2 className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Redo2 className="w-3.5 h-3.5" /></button>
          <div className="w-[1px] h-3.5 bg-gray-200 mx-1"></div>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer flex items-center"><Type className="w-3.5 h-3.5" /></button>
          <div className="w-[1px] h-3.5 bg-gray-200 mx-1"></div>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Bold className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Italic className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Underline className="w-3.5 h-3.5" /></button>
          <div className="w-[1px] h-3.5 bg-gray-200 mx-1"></div>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><AlignLeft className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><ChevronsUpDown className="w-3.5 h-3.5" /></button>
          <div className="w-[1px] h-3.5 bg-gray-200 mx-1"></div>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><List className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Outdent className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Indent className="w-3.5 h-3.5" /></button>
          <div className="w-[1px] h-3.5 bg-gray-200 mx-1"></div>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Quote className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Eraser className="w-3.5 h-3.5" /></button>
          <button type="button" className="p-1 hover:text-gray-900 rounded cursor-pointer"><Strikethrough className="w-3.5 h-3.5" /></button>
        </div>

        {/* Text Writing Area */}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Type Your Reply..."
          rows={12}
          className="flex-1 w-full p-4 rounded-xl bg-transparent text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none border-none resize-none leading-relaxed"
        />

        {/* 4. Attached Files Thumbnails matching Figma preview.png */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-4 pt-4 border-t border-gray-100">
            {attachments.map((att, index) => (
              <div
                key={index}
                className="relative group w-48 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-xs flex flex-col"
              >
                {att.preview ? (
                  <img src={att.preview} alt={att.name} className="w-full h-24 object-cover" />
                ) : (
                  <div className="w-full h-24 bg-gray-100 flex items-center justify-center">
                    <Paperclip className="w-6 h-6 text-gray-400" />
                  </div>
                )}
                <div className="p-2.5 flex flex-col">
                  <span className="text-[11px] font-semibold text-gray-800 truncate">
                    {att.name}
                  </span>
                  <span className="text-[10px] text-gray-400">{att.size}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachments(attachments.filter((_, i) => i !== index))}
                  className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-black text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
