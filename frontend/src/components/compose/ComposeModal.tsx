'use client';

import React, { useState, useRef, useEffect } from 'react';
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
  AlignCenter,
  ChevronsUpDown,
  ListOrdered,
  List,
  Indent,
  Outdent,
  Quote,
  Eraser,
  Strikethrough,
  X,
  ChevronDown,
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
  const [textSizeDropdownOpen, setTextSizeDropdownOpen] = useState(false);
  const [lineSpacing, setLineSpacing] = useState<'normal' | 'relaxed' | 'loose'>('normal');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active toolbar formats state to indicate what is ON and OFF
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    orderedList: false,
    unorderedList: false,
    alignLeft: true,
    alignCenter: false,
    quote: false,
    currentBlock: 'p',
  });

  // Attached files state
  const [attachments, setAttachments] = useState<Array<{ name: string; size: string; preview?: string }>>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  // Query editor state to detect active formats (bold, italic, underline, list, quote, etc.)
  const syncActiveFormats = () => {
    try {
      const isBold = document.queryCommandState('bold');
      const isItalic = document.queryCommandState('italic');
      const isUnderline = document.queryCommandState('underline');
      const isStrike = document.queryCommandState('strikeThrough');
      const isOrderedList = document.queryCommandState('insertOrderedList');
      const isUnorderedList = document.queryCommandState('insertUnorderedList');
      const isCenter = document.queryCommandState('justifyCenter');
      const blockValue = (document.queryCommandValue('formatBlock') || 'p').toLowerCase();

      setActiveFormats({
        bold: isBold,
        italic: isItalic,
        underline: isUnderline,
        strike: isStrike,
        orderedList: isOrderedList,
        unorderedList: isUnorderedList,
        alignLeft: !isCenter,
        alignCenter: isCenter,
        quote: blockValue.includes('quote'),
        currentBlock: blockValue,
      });
    } catch {}
  };

  // Rich-text command executor with selection preservation
  const executeFormat = (command: string, value: string | undefined = undefined) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setBody(editorRef.current.innerHTML);
    }
    syncActiveFormats();
  };

  // Toggle heading / text size
  const applyTextSize = (tag: string) => {
    executeFormat('formatBlock', `<${tag}>`);
    setTextSizeDropdownOpen(false);
  };

  // Toggle line spacing
  const toggleLineSpacing = () => {
    const next = lineSpacing === 'normal' ? 'relaxed' : lineSpacing === 'relaxed' ? 'loose' : 'normal';
    setLineSpacing(next);
  };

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
    let finalLeads = [...leads];
    if (leadInput.trim() && leadInput.includes('@')) {
      finalLeads.push(leadInput.trim());
    }

    const currentContent = editorRef.current?.innerHTML || body;

    if (finalLeads.length === 0) {
      setError('Please provide at least one recipient email address or upload a leads list.');
      return;
    }
    if (!subject.trim()) {
      setError('Please provide an email subject line.');
      return;
    }
    if (!currentContent.trim() || currentContent === '<br>') {
      setError('Please provide email body text.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        senderEmail,
        subject,
        body: currentContent,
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
      {/* 1. Top Header spanning completely across width */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0 w-full">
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
        <div className="w-full max-w-5xl mx-auto px-6 mt-3">
          <div className="p-3 text-sm bg-red-50 text-red-700 border border-red-200 rounded-xl flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Form Fields Section (Comfortable Sizing) */}
      <div className="w-full max-w-5xl mx-auto flex flex-col px-6 py-5 divide-y divide-gray-100">
        {/* From Field */}
        <div className="flex items-center py-3 text-sm">
          <span className="w-24 text-gray-500 font-medium">From</span>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100/70 hover:bg-gray-100 rounded-lg text-gray-800 font-medium text-sm">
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
        <div className="flex items-center justify-between py-3 text-sm gap-3">
          <div className="flex items-center gap-2 flex-1 flex-wrap min-w-0">
            <span className="w-24 text-gray-500 font-medium shrink-0">To</span>

            {/* Render Recipient Pills matching Figma multiplemail.png */}
            {leads.slice(0, 3).map((lead, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E8F5E9] border border-[#C8E6C9] text-gray-800 text-xs font-medium"
              >
                {lead}
                <button
                  type="button"
                  onClick={() => setLeads(leads.filter((_, i) => i !== idx))}
                  className="hover:text-red-600 cursor-pointer ml-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}

            {/* Overflow Counter Badge (+4) */}
            {leads.length > 3 && (
              <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-semibold">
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
              className="flex-1 min-w-[180px] py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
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
              className="flex items-center gap-1.5 text-xs font-semibold text-[#00A854] hover:text-[#008F47] px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload List</span>
            </button>
          </div>
        </div>

        {/* Subject Field */}
        <div className="flex items-center py-3 text-sm">
          <span className="w-24 text-gray-500 font-medium">Subject</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="flex-1 py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
          />
        </div>

        {/* Rate & Delay Parameters matching Figma */}
        <div className="flex items-center gap-8 py-3.5 text-sm">
          {/* Delay between 2 emails */}
          <div className="flex items-center gap-2">
            <span className="text-gray-700 font-medium">Delay between 2 emails</span>
            <input
              type="number"
              min={0}
              value={delayBetweenSendsSec}
              onChange={(e) => setDelayBetweenSendsSec(Math.max(0, parseInt(e.target.value, 10) || 0))}
              placeholder="00"
              className="w-16 py-1.5 px-2 rounded-lg bg-gray-50 border border-gray-200 text-center text-sm font-mono text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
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
              className="w-16 py-1.5 px-2 rounded-lg bg-gray-50 border border-gray-200 text-center text-sm font-mono text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* 3. Rich Text Editing Canvas & Toolbar matching Figma compose.png */}
      <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col px-6 pb-8">
        {/* Card container with light shadow matching Figma compose.png */}
        <div className="flex-1 flex flex-col bg-[#F9FAFB]/75 border border-gray-100 rounded-2xl shadow-[0_2px_16px_rgba(0,0,0,0.04)] p-4 min-h-[400px] relative">
          
          {/* 3A. Formatting Toolbar positioned AT THE TOP of the card container */}
          <div className="flex items-center gap-1.5 py-1.5 px-3 bg-white/95 rounded-xl border border-gray-100 shadow-2xs mb-4 text-gray-500 shrink-0 select-none flex-wrap">
            {/* Undo */}
            <button
              type="button"
              title="Undo"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('undo'); }}
              className="p-1 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            {/* Redo */}
            <button
              type="button"
              title="Redo"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('redo'); }}
              className="p-1 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-3.5 bg-gray-200 mx-0.5"></div>

            {/* Font Size Dropdown (TT ↕) */}
            <div className="relative">
              <button
                type="button"
                title="Text Size"
                onMouseDown={(e) => { e.preventDefault(); setTextSizeDropdownOpen(!textSizeDropdownOpen); }}
                className={`p-1 flex items-center gap-0.5 rounded transition-colors cursor-pointer ${
                  textSizeDropdownOpen || activeFormats.currentBlock !== 'p'
                    ? 'bg-emerald-50 text-emerald-700 font-bold'
                    : 'hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <ChevronDown className="w-2.5 h-2.5 text-gray-400" />
              </button>

              {/* Text Size Menu */}
              {textSizeDropdownOpen && (
                <div className="absolute top-full left-0 mt-1 w-32 bg-white rounded-lg border border-gray-100 shadow-lg py-1 z-50 animate-in fade-in text-xs">
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); applyTextSize('p'); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-gray-700 cursor-pointer"
                  >
                    Normal Text
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); applyTextSize('h3'); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-gray-900 font-semibold cursor-pointer"
                  >
                    Heading
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); applyTextSize('h2'); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-gray-900 font-bold cursor-pointer"
                  >
                    Large Title
                  </button>
                </div>
              )}
            </div>

            <div className="w-[1px] h-3.5 bg-gray-200 mx-0.5"></div>

            {/* Bold ('B') with ON/OFF Active Toggle */}
            <button
              type="button"
              title="Bold"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('bold'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.bold
                  ? 'bg-emerald-100 text-emerald-800 font-extrabold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            {/* Italic ('I') with ON/OFF Active Toggle */}
            <button
              type="button"
              title="Italic"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('italic'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.italic
                  ? 'bg-emerald-100 text-emerald-800 font-extrabold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            {/* Underline ('U') with ON/OFF Active Toggle */}
            <button
              type="button"
              title="Underline"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('underline'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.underline
                  ? 'bg-emerald-100 text-emerald-800 font-extrabold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Underline className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-3.5 bg-gray-200 mx-0.5"></div>

            {/* Align Toggle (Left / Center) */}
            <button
              type="button"
              title="Align"
              onMouseDown={(e) => {
                e.preventDefault();
                if (activeFormats.alignCenter) {
                  executeFormat('justifyLeft');
                } else {
                  executeFormat('justifyCenter');
                }
              }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.alignCenter
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              {activeFormats.alignCenter ? (
                <AlignCenter className="w-3.5 h-3.5" />
              ) : (
                <AlignLeft className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Line Spacing Toggle (↕) */}
            <button
              type="button"
              title={`Spacing: ${lineSpacing}`}
              onMouseDown={(e) => { e.preventDefault(); toggleLineSpacing(); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                lineSpacing !== 'normal'
                  ? 'bg-emerald-50 text-emerald-700 font-bold'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <ChevronsUpDown className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-3.5 bg-gray-200 mx-0.5"></div>

            {/* Numbered List (1=) with ON/OFF Toggle */}
            <button
              type="button"
              title="Numbered List"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('insertOrderedList'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.orderedList
                  ? 'bg-emerald-100 text-emerald-800 font-bold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>

            {/* Bulleted List (•=) with ON/OFF Toggle */}
            <button
              type="button"
              title="Bulleted List"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('insertUnorderedList'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.unorderedList
                  ? 'bg-emerald-100 text-emerald-800 font-bold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>

            {/* Outdent (|<) */}
            <button
              type="button"
              title="Outdent"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('outdent'); }}
              className="p-1 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              <Outdent className="w-3.5 h-3.5" />
            </button>

            {/* Indent (>|) */}
            <button
              type="button"
              title="Indent"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('indent'); }}
              className="p-1 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              <Indent className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-3.5 bg-gray-200 mx-0.5"></div>

            {/* Quote (“) with ON/OFF Toggle */}
            <button
              type="button"
              title="Quote"
              onMouseDown={(e) => {
                e.preventDefault();
                executeFormat('formatBlock', activeFormats.quote ? '<p>' : '<blockquote>');
              }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.quote
                  ? 'bg-emerald-100 text-emerald-800 font-bold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Quote className="w-3.5 h-3.5" />
            </button>

            {/* Clear Formatting / Eraser */}
            <button
              type="button"
              title="Clear formatting"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('removeFormat'); }}
              className="p-1 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>

            {/* Strikethrough with ON/OFF Toggle */}
            <button
              type="button"
              title="Strikethrough"
              onMouseDown={(e) => { e.preventDefault(); executeFormat('strikeThrough'); }}
              className={`p-1 rounded transition-colors cursor-pointer ${
                activeFormats.strike
                  ? 'bg-emerald-100 text-emerald-800 font-bold shadow-inner'
                  : 'hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3B. Writing Canvas situated BELOW the toolbar */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-placeholder="Type Your Reply..."
            data-placeholder="Type Your Reply..."
            onInput={(e) => {
              setBody(e.currentTarget.innerHTML);
              syncActiveFormats();
            }}
            onKeyUp={syncActiveFormats}
            onMouseUp={syncActiveFormats}
            className={`rich-editor flex-1 w-full text-sm text-gray-800 outline-none focus:outline-none min-h-[340px] overflow-y-auto whitespace-pre-wrap font-sans p-3 ${
              lineSpacing === 'loose'
                ? 'leading-loose'
                : lineSpacing === 'relaxed'
                ? 'leading-relaxed'
                : 'leading-normal'
            }`}
          />
        </div>

        {/* 4. Attached Files Thumbnails matching Figma preview.png */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-4 pt-4 border-t border-gray-100 mt-4">
            {attachments.map((att, index) => (
              <div
                key={index}
                className="relative group w-56 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-xs flex flex-col"
              >
                {att.preview ? (
                  <img src={att.preview} alt={att.name} className="w-full h-28 object-cover" />
                ) : (
                  <div className="w-full h-28 bg-gray-100 flex items-center justify-center">
                    <Paperclip className="w-6 h-6 text-gray-400" />
                  </div>
                )}
                <div className="p-3 flex flex-col">
                  <span className="text-xs font-semibold text-gray-800 truncate">
                    {att.name}
                  </span>
                  <span className="text-[11px] text-gray-400 mt-0.5">{att.size}</span>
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
