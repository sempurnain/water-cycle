import { useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { StudentRecord } from '../../types';

interface StudentSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectStudent?: (student: StudentRecord, className: string) => void;
  placeholder?: string;
  maxLength?: number;
  compact?: boolean;
  className?: string;
}

export function StudentSearchInput({
  value,
  onChange,
  onSelectStudent,
  placeholder = 'Ketik nama siswa kelas 5...',
  maxLength = 60,
  compact = false,
  className = '',
}: StudentSearchInputProps) {
  const { students, classes } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const blurTimerRef = useRef<number | null>(null);

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? students.filter((s) => {
          const clsName = (classMap.get(s.classId) || '').toLowerCase();
          return (
            s.nickname.toLowerCase().includes(q) ||
            s.studentNumber.toLowerCase().includes(q) ||
            clsName.includes(q)
          );
        })
      : students;

    return list.slice(0, 8);
  }, [students, classMap, value]);

  const handlePick = (stu: StudentRecord) => {
    const clsName = classMap.get(stu.classId) || 'Kelas 5';
    onChange(stu.nickname);
    onSelectStudent?.(stu, clsName);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      const chosen = matches[highlightIdx];
      if (chosen && value.trim().length > 0) {
        e.preventDefault();
        handlePick(chosen);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search
          className={`text-[#24394D]/45 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
            compact ? 'w-3.5 h-3.5 left-2.5' : 'w-4 h-4 left-3.5'
          }`}
        />
        <input
          type="text"
          maxLength={maxLength}
          value={value}
          onFocus={() => {
            if (blurTimerRef.current) {
              window.clearTimeout(blurTimerRef.current);
              blurTimerRef.current = null;
            }
            setHighlightIdx(0);
            setIsOpen(true);
          }}
          onBlur={() => {
            blurTimerRef.current = window.setTimeout(() => {
              setIsOpen(false);
            }, 150);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setHighlightIdx(0);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={
            className ||
            (compact
              ? 'w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-[#24394D]/15 text-xs font-bold focus:outline-none focus:border-[#1677B8]'
              : 'w-full pl-10 pr-3.5 py-3 rounded-xl bg-white border border-[#24394D]/20 text-sm font-bold focus:outline-none focus:border-[#1677B8]')
          }
        />
      </div>

      {isOpen && matches.length > 0 && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#24394D]/15 shadow-xl overflow-hidden max-h-60 overflow-y-auto"
        >
          {matches.map((stu, idx) => {
            const clsName = classMap.get(stu.classId) || 'Kelas 5';
            const active = idx === highlightIdx;
            return (
              <button
                key={stu.id}
                type="button"
                role="option"
                aria-selected={active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handlePick(stu);
                }}
                className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active ? 'bg-[#E3F4FC]' : 'hover:bg-[#F4F7FA]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#24394D] truncate">
                    {stu.nickname}
                  </p>
                  <p className="text-[11px] font-semibold text-[#1677B8] tabular-nums">
                    {clsName} · No. Absen {stu.studentNumber}
                  </p>
                </div>
                {stu.gender && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                      stu.gender === 'P'
                        ? 'bg-[#FDF0F5] text-[#B43C6E]'
                        : 'bg-[#EAF4FB] text-[#1677B8]'
                    }`}
                  >
                    {stu.gender}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
