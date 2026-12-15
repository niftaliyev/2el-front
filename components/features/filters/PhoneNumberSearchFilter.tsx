'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '@/contexts/LanguageContext';

interface PhoneNumberSearchFilterProps {
  value?: string;
  onSearch: (pattern: string | undefined) => void;
}

const PREFIX_OPTIONS = ['050', '051', '010', '055', '099', '070', '077', '060', '012'];
const DIGIT_GROUPS = [
  [0, 1, 2],
  [3, 4],
  [5, 6],
];

function parsePattern(pattern?: string): { prefix: string; digits: string[] } {
  if (!pattern) {
    return { prefix: '', digits: Array(7).fill('') };
  }
  const clean = pattern.replace(/[^0-9*]/g, '').padEnd(10, '*');
  const rawPrefix = clean.slice(0, 3);
  const prefix = PREFIX_OPTIONS.includes(rawPrefix) ? rawPrefix : '';
  const digits = clean
    .slice(3, 10)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? ch : ''));
  return { prefix, digits };
}

export default function PhoneNumberSearchFilter({ value, onSearch }: PhoneNumberSearchFilterProps) {
  const { t } = useLanguage();
  const initial = parsePattern(value);
  const [prefix, setPrefix] = useState<string>(initial.prefix);
  const [digits, setDigits] = useState<string[]>(initial.digits);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const parsed = parsePattern(value);
    setPrefix(parsed.prefix);
    setDigits(parsed.digits);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        (!mobileSheetRef.current || !mobileSheetRef.current.contains(target))
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isDropdownOpen && typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isDropdownOpen]);

  const hasAnyInput = prefix !== '' || digits.some((d) => d !== '');

  const buildPattern = (nextPrefix: string, nextDigits: string[]) => {
    if (nextPrefix === '' && nextDigits.every((d) => d === '')) {
      return undefined;
    }
    const p = nextPrefix || '***';
    const d = nextDigits.map((ch) => ch || '*').join('');
    return `${p}${d}`;
  };

  const handleSubmit = () => {
    if (!hasAnyInput) return;
    onSearch(buildPattern(prefix, digits));
  };

  const handleReset = () => {
    if (!hasAnyInput && !value) return;
    setPrefix('');
    setDigits(Array(7).fill(''));
    onSearch(undefined);
  };

  const handleDigitChange = (index: number, raw: string) => {
    const onlyDigit = raw.replace(/[^0-9]/g, '');
    if (!onlyDigit) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    const next = [...digits];
    next[index] = onlyDigit[onlyDigit.length - 1];
    setDigits(next);

    if (index < 6) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 6) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handlePaste = (startIndex: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '');
    if (!pasted) return;
    e.preventDefault();

    let offset = 0;
    let nextPrefix = prefix;
    if (pasted.length >= 10 && PREFIX_OPTIONS.includes(pasted.slice(0, 3))) {
      nextPrefix = pasted.slice(0, 3);
      setPrefix(nextPrefix);
      offset = 3;
      startIndex = 0;
    }

    const nextDigits = [...digits];
    let targetIdx = startIndex;
    for (let i = offset; i < pasted.length && targetIdx < 7; i++) {
      nextDigits[targetIdx] = pasted[i];
      targetIdx++;
    }
    setDigits(nextDigits);
    const focusIdx = Math.min(targetIdx, 6);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div className="bg-[#F6F7FA] rounded-[20px] px-3.5 py-4 lg:px-6 lg:py-6 mb-3 lg:mb-5">
      <div className="text-[14px] lg:text-[15px] font-medium text-[#212C3A] mb-3.5">
        {t('listings.enterAnyPartOfNumber') || 'Nömrənin istənilən hissəsini daxil edin'}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Prefix + 3-2-2 Digit Boxes */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 min-w-0">
          {/* Prefix Dropdown */}
          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className="w-[66px] sm:w-[86px] lg:w-[96px] h-[46px] lg:h-[50px] px-2.5 lg:px-3.5 bg-white border border-[#EAEBF2] hover:border-[#607afb] rounded-[12px] lg:rounded-[14px] flex items-center justify-between text-[14px] lg:text-[15px] font-medium text-[#212C3A] transition-colors cursor-pointer"
            >
              <span>{prefix || '***'}</span>
              <span className={`material-symbols-outlined !text-[18px] text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}>
                expand_more
              </span>
            </button>

            {isDropdownOpen && (
              <div className="hidden lg:block absolute left-0 top-full mt-1.5 w-[160px] bg-white rounded-2xl shadow-[0_6px_24px_rgba(0,0,0,0.1)] border border-[#EAEBF2] py-1.5 z-50 max-h-[260px] overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setPrefix('');
                    setIsDropdownOpen(false);
                  }}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-[14px] text-[#212C3A] hover:bg-[#F6F7FA] transition-colors cursor-pointer"
                >
                  <span>{t('listings.notRequired') || 'Vacib deyil'}</span>
                  <span
                    className={`w-4 h-4 rounded-full bg-white border flex items-center justify-center shrink-0 ${
                      prefix === '' ? 'border-[#607afb]' : 'border-[#EAEBF2]'
                    }`}
                  >
                    {prefix === '' && <span className="w-2 h-2 rounded-full bg-[#607afb]" />}
                  </span>
                </button>
                {PREFIX_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setPrefix(opt);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full px-3.5 py-2 flex items-center justify-between text-[14px] text-[#212C3A] hover:bg-[#F6F7FA] transition-colors cursor-pointer"
                  >
                    <span>{opt}</span>
                    <span
                      className={`w-4 h-4 rounded-full bg-white border flex items-center justify-center shrink-0 ${
                        prefix === opt ? 'border-[#607afb]' : 'border-[#EAEBF2]'
                      }`}
                    >
                      {prefix === opt && <span className="w-2 h-2 rounded-full bg-[#607afb]" />}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3 - 2 - 2 Digit Groups */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 flex-1 min-w-0">
            {DIGIT_GROUPS.map((group, gIdx) => (
              <div key={gIdx} className="flex items-center gap-1 lg:gap-1.5 flex-1 min-w-0" style={{ flexGrow: group.length }}>
                {group.map((idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={1}
                    placeholder="*"
                    value={digits[idx]}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={(e) => handlePaste(idx, e)}
                    className="w-full min-w-0 max-w-[52px] h-[46px] lg:h-[50px] bg-white border border-[#EAEBF2] hover:border-[#607afb] focus:border-[#607afb] rounded-[12px] lg:rounded-[14px] text-center text-[18px] lg:text-[21px] font-medium text-[#212C3A] placeholder:text-[#D5D8E2] outline-none transition-colors"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0">
          <button
            type="button"
            disabled={!hasAnyInput && !value}
            onClick={handleReset}
            className={`text-[14px] underline underline-offset-4 px-2 py-2 transition-colors ${
              hasAnyInput || value
                ? 'text-[#212C3A] hover:text-[#607afb] cursor-pointer'
                : 'text-[#B1B8C6] cursor-default'
            }`}
          >
            {t('common.reset')}
          </button>

          <button
            type="button"
            disabled={!hasAnyInput}
            onClick={handleSubmit}
            className={`flex-1 lg:flex-none lg:min-w-[180px] h-[46px] lg:h-[50px] px-6 rounded-[12px] lg:rounded-[14px] text-[14px] lg:text-[15px] font-semibold text-white transition-colors ${
              hasAnyInput
                ? 'bg-[#607afb] hover:bg-[#4e67e6] cursor-pointer'
                : 'bg-[#607afb]/45 cursor-default'
            }`}
          >
            {t('listings.searchNumber') || 'Nömrəni axtar'}
          </button>
        </div>
      </div>

      {/* Mobile Bottom Sheet for Operator Code */}
      {isDropdownOpen && typeof document !== 'undefined' && createPortal(
        <div className="lg:hidden fixed inset-0 z-[150] flex items-end justify-center">
          <div
            className="absolute inset-0 bg-black/40 cursor-pointer"
            onClick={() => setIsDropdownOpen(false)}
          />
          <div
            ref={mobileSheetRef}
            className="relative w-full bg-white rounded-t-[20px] max-h-[75vh] flex flex-col animate-in slide-in-from-bottom duration-200 shadow-2xl"
          >
            <div className="relative flex items-center justify-center px-5 py-4 border-b border-gray-100 shrink-0">
              <h3 className="text-[16px] font-semibold text-[#212C3A]">
                {t('listings.operatorCode') || 'Operator kodu'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(false)}
                className="absolute right-4 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
                aria-label={t('common.close') || 'Bağla'}
              >
                <span className="material-symbols-outlined !text-[20px]">close</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              <button
                type="button"
                onClick={() => {
                  setPrefix('');
                  setIsDropdownOpen(false);
                }}
                className="w-full py-3.5 px-5 flex items-center justify-between text-[15px] text-[#212C3A] active:bg-gray-50 transition-colors"
              >
                <span>{t('listings.notRequired') || 'Vacib deyil'}</span>
                <span
                  className={`w-5 h-5 rounded-full bg-white border flex items-center justify-center shrink-0 ${
                    prefix === '' ? 'border-[#607afb]' : 'border-[#EAEBF2]'
                  }`}
                >
                  {prefix === '' && <span className="w-[11px] h-[11px] rounded-full bg-[#607afb]" />}
                </span>
              </button>
              {PREFIX_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setPrefix(opt);
                    setIsDropdownOpen(false);
                  }}
                  className="w-full py-3.5 px-5 flex items-center justify-between text-[15px] text-[#212C3A] active:bg-gray-50 transition-colors"
                >
                  <span>{opt}</span>
                  <span
                    className={`w-5 h-5 rounded-full bg-white border flex items-center justify-center shrink-0 ${
                      prefix === opt ? 'border-[#607afb]' : 'border-[#EAEBF2]'
                    }`}
                  >
                    {prefix === opt && <span className="w-[11px] h-[11px] rounded-full bg-[#607afb]" />}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
