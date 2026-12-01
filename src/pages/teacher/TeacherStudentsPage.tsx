import { useMemo, useState } from 'react';
import { UserPlus, Upload, Users, Edit2, Check, Trash2, Search } from 'lucide-react';
import { TeacherLayout } from './TeacherLayout';
import { useAppStore } from '../../store/useAppStore';
import {
  saveTeacherClass,
  saveTeacherStudent,
  deleteTeacherStudent,
} from '../../services/firebase';
import { StudentRecord } from '../../types';

export function TeacherStudentsPage() {
  const {
    teacher,
    isDemoMode,
    classes,
    students,
    addStudent,
    updateStudent,
    deleteStudent,
    addStudentsBatch,
  } = useAppStore();

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [nickname, setNickname] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [searchQuery, setSearchQuery] = useState('');
  const [csvMessage, setCsvMessage] = useState<string | null>(null);
  const [groupSize, setGroupSize] = useState(4);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNumber, setEditNumber] = useState('');
  const [editGender, setEditGender] = useState<'L' | 'P'>('L');

  const activeClassId = selectedClassId || classes[0]?.id || '';

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => (activeClassId ? s.classId === activeClassId : true))
      .filter((s) =>
        q
          ? s.nickname.toLowerCase().includes(q) || s.studentNumber.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => {
        const na = parseInt(a.studentNumber, 10);
        const nb = parseInt(b.studentNumber, 10);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.studentNumber.localeCompare(b.studentNumber);
      });
  }, [students, activeClassId, searchQuery]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim() || !studentNumber.trim() || !teacher || !activeClassId) return;
    const newStu: StudentRecord = {
      id: `stu-${Date.now()}`,
      teacherId: teacher.uid,
      classId: activeClassId,
      nickname: nickname.trim(),
      studentNumber: /^\d+$/.test(studentNumber.trim())
        ? studentNumber.trim().padStart(2, '0')
        : studentNumber.trim(),
      gender,
      totalScore: 0,
      totalStars: 0,
      level: 1,
      evaluationAverage: 0,
      missionsCompleted: 0,
    };
    addStudent(newStu);
    if (!isDemoMode) {
      const cls = classes.find((c) => c.id === activeClassId);
      if (cls) await saveTeacherClass({ ...cls, teacherId: teacher.uid }).catch(() => {});
      await saveTeacherStudent(newStu).catch(() => {});
    }
    setNickname('');
    setStudentNumber('');
  };

  const handleSaveEdit = async (stu: StudentRecord) => {
    if (!editName.trim()) return;
    const updated: StudentRecord = {
      ...stu,
      teacherId: teacher?.uid || stu.teacherId,
      nickname: editName.trim(),
      studentNumber: editNumber.trim() || stu.studentNumber,
      gender: editGender,
    };
    updateStudent(updated);
    if (!isDemoMode && teacher) {
      await saveTeacherStudent(updated).catch(() => {});
    }
    setEditingId(null);
  };

  const handleDelete = async (stu: StudentRecord) => {
    deleteStudent(stu.id);
    if (!isDemoMode) {
      await deleteTeacherStudent(stu.id).catch(() => {});
    }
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
      const parts = line.split(/[,;]/).map((p) => p.trim());
      if (parts.length >= 2 && !parts[0].toLowerCase().includes('nama')) {
        parsed.push({
          id: `stu-csv-${Date.now()}-${idx}`,
          teacherId: teacher.uid,
          classId: activeClassId,
          nickname: parts[0].slice(0, 60),
          studentNumber: parts[1].slice(0, 20),
          gender: parts[2]?.toUpperCase() === 'P' ? 'P' : 'L',
          totalScore: 0,
          totalStars: 0,
          level: 1,
          evaluationAverage: 0,
          missionsCompleted: 0,
        });
      }
    });

    if (parsed.length > 0) {
      addStudentsBatch(parsed);
      if (!isDemoMode) {
        await Promise.all(parsed.map((s) => saveTeacherStudent(s).catch(() => {})));
      }
      setCsvMessage(`Berhasil mengimpor ${parsed.length} siswa dari file CSV.`);
    } else {
      setCsvMessage('Format CSV tidak terbaca. Gunakan format: NamaLengkap,NomorAbsen,L/P per baris.');
    }
    e.target.value = '';
  };

  const squadGroups: StudentRecord[][] = [];
  for (let i = 0; i < filteredStudents.length; i += groupSize) {
    squadGroups.push(filteredStudents.slice(i, i + groupSize));
  }

  return (
    <TeacherLayout title="Kelola Siswa & Kelompok">
      <div className="bg-white rounded-2xl p-6 border border-[#24394D]/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-extrabold text-[#24394D]">
            Tambah Siswa Kelas 5
          </h2>
          <select
            value={activeClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-4 py-2 rounded-xl border border-[#24394D]/20 text-sm font-bold bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleAddStudent} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            maxLength={60}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Nama Lengkap Siswa"
            className="sm:col-span-2 px-4 py-2.5 rounded-xl border border-[#24394D]/20 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              required
              maxLength={12}
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              placeholder="No. Absen"
              className="w-24 px-3 py-2.5 rounded-xl border border-[#24394D]/20 text-sm"
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'L' | 'P')}
              className="flex-1 px-3 py-2.5 rounded-xl border border-[#24394D]/20 text-sm font-bold bg-white"
            >
              <option value="L">L</option>
              <option value="P">P</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1677B8] text-white font-display font-bold text-sm hover:bg-[#126298] cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Tambah Siswa
          </button>
        </form>

        <div className="pt-4 border-t border-[#24394D]/10 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-[#24394D]/70">
            Impor CSV: <span className="font-mono">NamaLengkap,NomorAbsen,L/P</span>
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-bold text-[#24394D] hover:bg-[#E7EEF5] cursor-pointer">
            <Upload className="w-4 h-4 text-[#1677B8]" />
            <span>Pilih File CSV</span>
            <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
          </label>
        </div>
        {csvMessage && <p className="text-xs font-bold text-[#4F8A47]">{csvMessage}</p>}
      </div>

      <div className="bg-white rounded-2xl p-6 border border-[#24394D]/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-[#24394D]">
            Daftar Siswa ({filteredStudents.length})
          </h2>
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-[#24394D]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari siswa..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F4F7FA] border border-[#24394D]/15 text-xs font-semibold"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#24394D]/10 text-xs font-bold text-[#24394D]/70">
                <th className="py-2.5 pr-4">No. Absen</th>
                <th className="py-2.5 pr-4">Nama Lengkap</th>
                <th className="py-2.5 pr-4">L/P</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((s) => {
                const isEditing = editingId === s.id;
                return (
                  <tr key={s.id} className="border-b border-[#24394D]/6 tabular-nums">
                    <td className="py-2.5 pr-4 font-mono font-bold text-[#1677B8]">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editNumber}
                          onChange={(e) => setEditNumber(e.target.value)}
                          className="w-16 px-2 py-1 rounded border border-[#1677B8] text-xs"
                        />
                      ) : (
                        s.studentNumber
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-[#24394D]">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2.5 py-1 rounded border border-[#1677B8] text-sm"
                        />
                      ) : (
                        s.nickname
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      {isEditing ? (
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value as 'L' | 'P')}
                          className="px-2 py-1 rounded border border-[#1677B8] text-xs font-bold"
                        >
                          <option value="L">L</option>
                          <option value="P">P</option>
                        </select>
                      ) : (
                        s.gender || 'L'
                      )}
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#83BC7A] text-white text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Simpan
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(s.id);
                              setEditName(s.nickname);
                              setEditNumber(s.studentNumber);
                              setEditGender(s.gender || 'L');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#24394D]/15 text-xs font-bold cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-xs font-bold text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-[#24394D]/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-[#24394D] inline-flex items-center gap-2">
            <Users className="w-5 h-5 text-[#83BC7A]" />
            Pembagian Kelompok Squad Otomatis
          </h2>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>Anggota per kelompok:</span>
            {[3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setGroupSize(n)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  groupSize === n ? 'bg-[#83BC7A] text-white' : 'bg-[#F4F7FA] text-[#24394D]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {squadGroups.map((grp, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-[#F4F7FA] border border-[#24394D]/10 space-y-1.5"
            >
              <p className="font-display font-extrabold text-sm text-[#1677B8]">
                Kelompok {idx + 1}
              </p>
              <p className="text-xs text-[#24394D]/80">
                {grp.map((m) => `${m.nickname} (#${m.studentNumber})`).join(' · ')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </TeacherLayout>
  );
}
