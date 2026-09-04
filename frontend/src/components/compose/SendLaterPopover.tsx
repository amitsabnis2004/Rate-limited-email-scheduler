'use client';

import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { addDays, setHours, setMinutes } from 'date-fns';

interface SendLaterPopoverProps {
  onClose: () => void;
  onSelectTime: (date: Date) => void;
  selectedTime?: Date | null;
}

export function SendLaterPopover({ onClose, onSelectTime, selectedTime }: SendLaterPopoverProps) {
  const [customDateTime, setCustomDateTime] = useState(
    selectedTime ? selectedTime.toISOString().slice(0, 16) : ''
  );

  const getPreset = (hour: number, minute: number = 0) => {
    const tomorrow = addDays(new Date(), 1);
    return setMinutes(setHours(tomorrow, hour), minute);
  };

  const handleApplyPreset = (presetDate: Date) => {
    onSelectTime(presetDate);
    onClose();
  };

  const handleApplyCustom = () => {
    if (customDateTime) {
      onSelectTime(new Date(customDateTime));
      onClose();
    }
  };

  return (
    <div className="absolute top-12 right-0 w-72 bg-white rounded-2xl border border-gray-100 shadow-[0_8px_30px_rgba(0,0,0,0.12)] p-5 z-50 text-xs select-none animate-in fade-in zoom-in-95 duration-150">
      {/* Title */}
      <h4 className="font-bold text-gray-900 text-sm mb-4">Send Later</h4>

      {/* Date & Time Picker */}
      <div className="relative mb-4">
        <input
          type="datetime-local"
          value={customDateTime}
          onChange={(e) => setCustomDateTime(e.target.value)}
          className="w-full py-2 px-3 pl-8 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-800 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
        />
        <Calendar className="w-4 h-4 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
      </div>

      {/* Presets List */}
      <div className="flex flex-col divide-y divide-gray-50 mb-5">
        <button
          type="button"
          onClick={() => handleApplyPreset(getPreset(9, 0))}
          className="py-2 text-left text-xs text-gray-600 hover:text-emerald-700 hover:bg-gray-50 px-2 rounded-md transition-colors cursor-pointer"
        >
          Tomorrow
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset(getPreset(10, 0))}
          className="py-2 text-left text-xs text-gray-600 hover:text-emerald-700 hover:bg-gray-50 px-2 rounded-md transition-colors cursor-pointer"
        >
          Tomorrow, 10:00 AM
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset(getPreset(11, 0))}
          className="py-2 text-left text-xs text-gray-600 hover:text-emerald-700 hover:bg-gray-50 px-2 rounded-md transition-colors cursor-pointer"
        >
          Tomorrow, 11:00 AM
        </button>
        <button
          type="button"
          onClick={() => handleApplyPreset(getPreset(15, 0))}
          className="py-2 text-left text-xs text-gray-600 hover:text-emerald-700 hover:bg-gray-50 px-2 rounded-md transition-colors cursor-pointer"
        >
          Tomorrow, 3:00 PM
        </button>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-800 font-medium px-2 py-1 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApplyCustom}
          className="px-4 py-1.5 rounded-full border border-[#00A854] text-[#00A854] hover:bg-[#E8F5E9] font-medium text-xs transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
