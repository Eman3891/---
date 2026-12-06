import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

interface ComboFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
  id?: string;
  dir?: 'ltr' | 'rtl';
}

export function ComboField({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
  id,
  dir,
}: ComboFieldProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={inputId}
        className="block text-xs font-bold text-[#173B56] mb-1.5"
      >
        {label}
        {required && <span className="text-[#ba1a1a] mr-1">*</span>}
      </label>
      <div className="relative flex items-center">
        <input
          id={inputId}
          type="text"
          dir={dir}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-11 pr-3.5 pl-10 rounded-lg border border-slate-200 bg-white text-sm text-[#191c1e] placeholder:text-slate-400 focus:outline-none focus:border-[#269B91] focus:ring-2 focus:ring-[#269B91]/15 transition-colors"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={`اختيار ${label} من القائمة`}
          aria-expanded={open}
          className="absolute left-1.5 w-8 h-8 flex items-center justify-center rounded-md text-slate-500 hover:text-[#173B56] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute z-20 mt-1 w-full max-h-52 overflow-y-auto rounded-lg bg-white border border-slate-200 shadow-lg py-1"
        >
          {options.map((opt) => {
            const isSelected = opt === value;
            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-right px-3.5 py-2 text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#269B91]/10 text-[#006a63] font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
