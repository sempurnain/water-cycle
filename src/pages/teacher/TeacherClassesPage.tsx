import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  UserPlus,
  Search,
  Upload,
  Users,
  School,
} from 'lucide-react';
import { TeacherLayout } from './TeacherLayout';
import { useAppStore } from '../../store/useAppStore';
import {
  saveTeacherClass,
  deleteTeacherClass,
  saveTeacherStudent,
  deleteTeacherStudent,
} from '../../services/firebase';
import { ClassroomClass, StudentRecord } from '../../types';
import { KELAS_5A_ID } from '../../data/grade5Students';

export function TeacherClassesPage() {
  const {
    teacher,
    isDemoMode,
    classes,
    students,
    addClass,
    updateClass,
    deleteClass,
    addStudent,
    updateStudent,
    deleteStudent,
    addStudentsBatch,
  } = useAppStore();

  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes.find((c) => c.id === KELAS_5A_ID)?.id || classes[0]?.id || '',
  );
  const activeClassId =
    classes.some((c) => c.id === selectedClassId)
      ? selectedClassId
      : classes[0]?.id || '';

  // Class rename/add states
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('Kelas 5 SD/MI');
  const [newClassYear, setNewClassYear] = useState('2025/2026');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');

  // Add student states
  const [studentName, setStudentName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [studentGender, setStudentGender] = useState<'L' | 'P'>('L');
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Edit student row states
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentNumber, setEditStudentNumber] = useState('');
  const [editStudentGender, setEditStudentGender] = useState<'L' | 'P'>('L');
  const [editStudentClassId, setEditStudentClassId] = useState('');

  const activeClass = useMemo(
    () => classes.find((c) => c.id === activeClassId) || classes[0],
    [classes, activeClassId],
  );

  const classStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => s.classId === activeClassId)
      .filter((s) => (genderFilter === 'ALL' ? true : (s.gender || 'L') === genderFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.nickname.toLowerCase().includes(q) ||
          s.studentNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const na = parseInt(a.studentNumber, 10);
        const nb = parseInt(b.studentNumber, 10);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.studentNumber.localeCompare(b.studentNumber);
      });
  }, [students, activeClassId, genderFilter, searchQuery]);

  const nextAbsenSuggestion = useMemo(() => {
    const nums = students
      .filter((s) => s.classId === activeClassId)
      .map((s) => parseInt(s.studentNumber, 10))
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 0;
    return String(maxNum + 1).padStart(2, '0');
  }, [students, activeClassId]);

  const syncStudentToCloud = async (stu: StudentRecord) => {
    if (isDemoMode || !teacher) return;
    const cls = classes.find((c) => c.id === stu.classId);
    if (cls) {
      await saveTeacherClass({ ...cls, teacherId: teacher.uid }).catch(() => {});
    }
    await saveTeacherStudent({ ...stu, teacherId: teacher.uid }).catch(() => {});
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !teacher) return;
    const newCls: ClassroomClass = {
      id: `cls-${Date.now()}`,
      teacherId: teacher.uid,
      name: newClassName.trim(),
      grade: newClassGrade.trim() || 'Kelas 5 SD/MI',
      academicYear: newClassYear.trim() || '2025/2026',
      studentCount: 0,
      createdAt: new Date().toISOString(),
    };
    addClass(newCls);
    setSelectedClassId(newCls.id);
    if (!isDemoMode) {
      await saveTeacherClass(newCls).catch(() => {});
    }
    setNewClassName('');
    setShowAddClass(false);
    setFeedbackMsg(`Kelas "${newCls.name}" berhasil ditambahkan.`);
  };

  const handleSaveClassEdit = async (cls: ClassroomClass) => {
    if (!editClassName.trim()) return;
    const updated = { ...cls, name: editClassName.trim() };
    updateClass(updated);
    if (!isDemoMode && teacher) {
      await saveTeacherClass({ ...updated, teacherId: teacher.uid }).catch(() => {});
    }
    setEditingClassId(null);
  };

  const handleDeleteClass = async (id: string) => {
    if (classes.length <= 1) return;
    deleteClass(id);
    if (selectedClassId === id) {
      const next = classes.find((c) => c.id !== id);
      if (next) setSelectedClassId(next.id);
    }
    if (!isDemoMode) {
      await deleteTeacherClass(id).catch(() => {});
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !teacher || !activeClassId) return;
    const absenRaw = studentNumber.trim() || nextAbsenSuggestion;
    const formattedAbsen = /^\d+$/.test(absenRaw)
      ? absenRaw.padStart(2, '0')
      : absenRaw;

    const newStu: StudentRecord = {
      id: `stu-${Date.now()}`,
      teacherId: teacher.uid,
      classId: activeClassId,
      nickname: studentName.trim(),
      studentNumber: formattedAbsen,
      gender: studentGender,
      totalScore: 0,
      totalStars: 0,
      level: 1,
      evaluationAverage: 0,
      missionsCompleted: 0,
    };
    addStudent(newStu);
    await syncStudentToCloud(newStu);
    setStudentName('');
    setStudentNumber('');
    setFeedbackMsg(
      `Siswa "${newStu.nickname}" (No. ${newStu.studentNumber}) ditambahkan ke ${activeClass?.name || 'kelas'}.`,
    );
  };

  const startEditStudent = (stu: StudentRecord) => {
    setEditingStudentId(stu.id);
    setEditStudentName(stu.nickname);
    setEditStudentNumber(stu.studentNumber);
    setEditStudentGender(stu.gender || 'L');
    setEditStudentClassId(stu.classId);
  };

  const handleSaveStudentEdit = async (stu: StudentRecord) => {
    if (!editStudentName.trim()) return;
    const absenClean = editStudentNumber.trim() || stu.studentNumber;
    const updated: StudentRecord = {
      ...stu,
      teacherId: teacher?.uid || stu.teacherId,
      classId: editStudentClassId || stu.classId,
      nickname: editStudentName.trim(),
      studentNumber: /^\d+$/.test(absenClean) ? absenClean.padStart(2, '0') : absenClean,
      gender: editStudentGender,
    };
    updateStudent(updated);
    await syncStudentToCloud(updated);
    setEditingStudentId(null);
    setFeedbackMsg(`Data siswa "${updated.nickname}" berhasil diperbarui.`);
  };

  const handleDeleteStudent = async (stu: StudentRecord) => {
    deleteStudent(stu.id);
    if (!isDemoMode) {
      await deleteTeacherStudent(stu.id).catch(() => {});
    }
    setFeedbackMsg(`Siswa "${stu.nickname}" telah dihapus dari daftar.`);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !teacher || !activeClassId) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: StudentRecord[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/[,;\t]/).map((p) => p.trim());
      if (parts.length >= 2 && !parts[0].toLowerCase().includes('nama')) {
        const rawNo = parts[0];
        const looksLikeNoFirst = /^\d+$/.test(rawNo);
        const num = looksLikeNoFirst ? rawNo.padStart(2, '0') : parts[1].slice(0, 20);
        const nama = looksLikeNoFirst ? parts[1] : parts[0];
        const rawGender = (parts[2] || '').toUpperCase();
        const gender: 'L' | 'P' = rawGender === 'P' ? 'P' : 'L';
        if (nama) {
          parsed.push({
            id: `stu-csv-${Date.now()}-${idx}`,
            teacherId: teacher.uid,
            classId: activeClassId,
            nickname: nama.slice(0, 60),
            studentNumber: num.slice(0, 20),
            gender,
            totalScore: 0,
            totalStars: 0,
            level: 1,
            evaluationAverage: 0,
            missionsCompleted: 0,
          });
        }
      }
    });

    if (parsed.length > 0) {
      addStudentsBatch(parsed);
      if (!isDemoMode) {
        const cls = classes.find((c) => c.id === activeClassId);
        if (cls) {
          await saveTeacherClass({ ...cls, teacherId: teacher.uid }).catch(() => {});
        }
        await Promise.all(parsed.map((s) => saveTeacherStudent(s).catch(() => {})));
      }
      setFeedbackMsg(`Berhasil mengimpor ${parsed.length} siswa ke ${activeClass?.name}.`);
    } else {
      setFeedbackMsg('Format CSV tidak terbaca. Gunakan: No,NamaLengkap,L/P per baris.');
    }
    e.target.value = '';
  };

  return (
    <TeacherLayout title="Kelola Kelas & Siswa Kelas 5">
      {/* KARTU PILIHAN KELAS (5A & 5B) */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#24394D]/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#24394D]">
              Daftar Kelas ({classes.length})
            </h2>
            <p className="text-xs text-[#24394D]/70">
              Pilih Kelas 5A atau Kelas 5B untuk mengelola, menambah, atau mengedit nama siswa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddClass((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E3F4FC] cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#1677B8]" />
            {showAddClass ? 'Tutup Form Kelas' : 'Tambah Kelas Baru'}
          </button>
        </div>

        {showAddClass && (
          <form
            onSubmit={handleCreateClass}
            className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="Nama Kelas (mis. Kelas 5C)"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
            />
            <input
              type="text"
              required
              value={newClassGrade}
              onChange={(e) => setNewClassGrade(e.target.value)}
              placeholder="Tingkat"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
            />
            <input
              type="text"
              required
              value={newClassYear}
              onChange={(e) => setNewClassYear(e.target.value)}
              placeholder="Tahun Ajaran"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298] cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Simpan Kelas
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((cls) => {
            const countAll = students.filter((s) => s.classId === cls.id).length;
            const countMale = students.filter(
              (s) => s.classId === cls.id && (s.gender || 'L') === 'L',
            ).length;
            const countFemale = students.filter(
              (s) => s.classId === cls.id && s.gender === 'P',
            ).length;
            const isSelected = cls.id === activeClassId;

            return (
              <div
                key={cls.id}
                onClick={() => {
                  if (editingClassId !== cls.id) setSelectedClassId(cls.id);
                }}
                className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#EBF6FD] border-[#1677B8] shadow-sm'
                    : 'bg-[#F4F7FA] border-[#24394D]/10 hover:border-[#70C8E8]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#1677B8] text-white'
                          : 'bg-white text-[#1677B8] border border-[#24394D]/10'
                      }`}
                    >
                      <School className="w-5 h-5" />
                    </div>
                    <div>
                      {editingClassId === cls.id ? (
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={editClassName}
                            onChange={(e) => setEditClassName(e.target.value)}
                            className="px-3 py-1 rounded-lg bg-white border border-[#1677B8] text-sm font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveClassEdit(cls)}
                            className="p-1.5 rounded-lg bg-[#83BC7A] text-white cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClassId(null)}
                            className="p-1.5 rounded-lg bg-white border border-[#24394D]/15 text-[#24394D] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <h3 className="font-display text-lg font-extrabold text-[#24394D]">
                          {cls.name}
                        </h3>
                      )}
                      <p className="text-xs text-[#24394D]/70 mt-0.5 tabular-nums">
                        {cls.grade} · Tahun Ajaran {cls.academicYear}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClassId(cls.id);
                        setEditClassName(cls.name);
                      }}
                      className="p-2 rounded-lg bg-white border border-[#24394D]/15 text-[#24394D] hover:text-[#1677B8] cursor-pointer"
                      aria-label={`Edit nama ${cls.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {classes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(cls.id)}
                        className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label={`Hapus ${cls.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#24394D]/10 text-xs tabular-nums">
                  <span className="font-extrabold text-[#1677B8]">
                    {countAll} Siswa ({countMale} L · {countFemale} P)
                  </span>
                  <span
                    className={`font-bold ${
                      isSelected ? 'text-[#1677B8]' : 'text-[#24394D]/65'
                    }`}
                  >
                    {isSelected ? 'Sedang Ditampilkan' : 'Klik untuk Kelola Siswa'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* KELOLA SISWA DI KELAS TERPILIH */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#24394D]/10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#1677B8]" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#24394D]">
                Kelola Siswa · {activeClass?.name || 'Kelas 5'}
              </h2>
              <p className="text-xs text-[#24394D]/70">
                Tambah siswa baru atau klik Edit pada baris siswa untuk memperbarui nama, nomor absen, atau jenis kelamin.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E7EEF5] cursor-pointer">
            <Upload className="w-4 h-4 text-[#1677B8]" />
            <span>Impor CSV</span>
            <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
          </label>
        </div>

        {/* Form Tambah Siswa */}
        <form
          onSubmit={handleAddStudent}
          className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <label className="sm:col-span-2 block">
            <span className="block text-[11px] font-bold text-[#24394D]/75 mb-1">
              No. Absen
            </span>
            <input
              type="text"
              maxLength={12}
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              placeholder={nextAbsenSuggestion}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-bold tabular-nums"
            />
          </label>
          <label className="sm:col-span-5 block">
            <span className="block text-[11px] font-bold text-[#24394D]/75 mb-1">
              Nama Lengkap Siswa
            </span>
            <input
              type="text"
              required
              maxLength={60}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Contoh: Ahmad Rizky Pratama"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-semibold"
            />
          </label>
          <label className="sm:col-span-2 block">
            <span className="block text-[11px] font-bold text-[#24394D]/75 mb-1">
              L / P
            </span>
            <select
              value={studentGender}
              onChange={(e) => setStudentGender(e.target.value as 'L' | 'P')}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#24394D]/20 text-sm font-bold"
            >
              <option value="L">L (Laki-laki)</option>
              <option value="P">P (Perempuan)</option>
            </select>
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298] cursor-pointer min-h-[42px]"
            >
              <UserPlus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </div>
        </form>

        {feedbackMsg && (
          <div className="px-4 py-2.5 rounded-xl bg-[#E7F5E5] border border-[#83BC7A]/60 text-xs font-bold text-[#3B7334] flex items-center justify-between gap-2">
            <span>{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-[#3B7334] hover:opacity-70 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search & Filter Gender */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#24394D]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau nomor absen..."
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-sm font-semibold focus:outline-none focus:border-[#1677B8]"
            />
          </div>

          <div className="inline-flex rounded-xl bg-[#F4F7FA] p-1 border border-[#24394D]/10 text-xs font-bold">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'L', label: 'Laki-laki (L)' },
                { id: 'P', label: 'Perempuan (P)' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderFilter(g.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  genderFilter === g.id
                    ? 'bg-[#1677B8] text-white'
                    : 'text-[#24394D]/80 hover:text-[#1677B8]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabel Daftar Siswa */}
        <div className="overflow-x-auto border border-[#24394D]/10 rounded-xl">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FA] text-xs font-extrabold text-[#24394D]/75 border-b border-[#24394D]/10">
              <tr>
                <th className="px-4 py-3 w-24">No. Absen</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3 w-28">Jenis Kelamin</th>
                <th className="px-4 py-3 w-44 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#24394D]/8 tabular-nums">
              {classStudents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#24394D]/60">
                    Tidak ada siswa ditemukan di {activeClass?.name || 'kelas ini'}.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu) => {
                  const isEditing = editingStudentId === stu.id;
                  return (
                    <tr key={stu.id} className="hover:bg-[#F7FBFF]">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#1677B8]">
                        {isEditing ? (
                          <input
                            type="text"
                            maxLength={12}
                            value={editStudentNumber}
                            onChange={(e) => setEditStudentNumber(e.target.value)}
                            className="w-16 px-2 py-1 rounded-lg bg-white border border-[#1677B8] text-xs font-bold"
                          />
                        ) : (
                          stu.studentNumber
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-[#24394D]">
                        {isEditing ? (
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              maxLength={60}
                              value={editStudentName}
                              onChange={(e) => setEditStudentName(e.target.value)}
                              className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-white border border-[#1677B8] text-sm font-semibold"
                            />
                            <select
                              value={editStudentClassId}
                              onChange={(e) => setEditStudentClassId(e.target.value)}
                              className="px-2 py-1 rounded-lg bg-white border border-[#24394D]/20 text-xs font-bold"
                            >
                              {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          stu.nickname
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <select
                            value={editStudentGender}
                            onChange={(e) => setEditStudentGender(e.target.value as 'L' | 'P')}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#1677B8] text-xs font-bold"
                          >
                            <option value="L">L</option>
                            <option value="P">P</option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold ${
                              stu.gender === 'P'
                                ? 'bg-[#FDF0F5] text-[#B43C6E]'
                                : 'bg-[#EAF4FB] text-[#1677B8]'
                            }`}
                          >
                            {stu.gender || 'L'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveStudentEdit(stu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#83BC7A] text-white text-xs font-bold cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStudentId(null)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7FA] text-[#24394D] text-xs font-bold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditStudent(stu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:border-[#1677B8] hover:text-[#1677B8] cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(stu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </TeacherLayout>
  );
}
