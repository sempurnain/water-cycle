import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  School,
  ClipboardList,
  LogOut,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { signOutTeacher } from '../../services/firebase';

export function TeacherLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { teacher, isDemoMode, setTeacherAuth } = useAppStore();

  useEffect(() => {
    if (!teacher) {
      navigate('/teacher/login');
    }
  }, [teacher, navigate]);

  if (!teacher) return null;

  const links = [
    {
      label: 'Ringkasan',
      to: '/teacher/dashboard',
      icon: LayoutDashboard,
      matchPaths: ['/teacher/dashboard'],
    },
    {
      label: 'Perangkat Ajar Kelas',
      to: '/teacher/handbook',
      icon: BookOpen,
      matchPaths: ['/teacher/handbook'],
    },
    {
      label: 'Kelola Kelas',
      to: '/teacher/classes',
      icon: School,
      matchPaths: ['/teacher/classes', '/teacher/students'],
    },
    {
      label: 'Sesi Kelas',
      to: '/teacher/sessions',
      icon: ClipboardList,
      matchPaths: ['/teacher/sessions', '/teacher/reports'],
    },
  ];

  const handleLogout = async () => {
    if (!isDemoMode) {
      await signOutTeacher().catch(() => {});
    }
    setTeacherAuth(null, false);
    navigate('/teacher/login');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F4F7FA]">
      {/* Teacher Header & Left-Aligned Bar */}
      <div className="bg-white border-b border-[#24394D]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 pb-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#24394D]">
              {title}
            </h1>

            <div className="flex items-center gap-3 text-xs font-semibold text-[#24394D]/80">
              <span>{teacher.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#24394D]/15 text-[#24394D] hover:bg-[#F4F7FA] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </div>

          {/* Left-Aligned Navigation Bar */}
          <nav
            aria-label="Navigasi Dasbor Guru"
            className="flex flex-wrap items-center justify-start gap-2 pt-2 border-t border-[#24394D]/8"
          >
            {links.map((item) => {
              const Icon = item.icon;
              const active = item.matchPaths.includes(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1677B8] text-white shadow-xs'
                      : 'bg-[#F4F7FA] text-[#24394D]/85 hover:bg-[#E3F4FC] hover:text-[#1677B8]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <main className="space-y-6">{children}</main>
      </div>
    </div>
  );
}
