import { ClassroomClass, StudentRecord } from '../types';

export const KELAS_5A_ID = 'kelas-5a';
export const KELAS_5B_ID = 'kelas-5b';

interface RawStudentSeed {
  no: number;
  name: string;
  gender: 'L' | 'P';
}

const RAW_KELAS_5A: RawStudentSeed[] = [
  { no: 1, name: 'Ahmad Rizky Pratama', gender: 'L' },
  { no: 2, name: 'Siti Aulia Ramadhani', gender: 'P' },
  { no: 3, name: 'Muhammad Fajar Nugroho', gender: 'L' },
  { no: 4, name: 'Nurul Azizah Putri', gender: 'P' },
  { no: 5, name: 'Dimas Arya Saputra', gender: 'L' },
  { no: 6, name: 'Nabila Putri Maharani', gender: 'P' },
  { no: 7, name: 'Rafi Alfarizi', gender: 'L' },
  { no: 8, name: 'Zahra Khairunnisa', gender: 'P' },
  { no: 9, name: 'Bagas Aditya Firmansyah', gender: 'L' },
  { no: 10, name: 'Alya Safitri', gender: 'P' },
  { no: 11, name: 'Fikri Ramadhan', gender: 'L' },
  { no: 12, name: 'Intan Permata Sari', gender: 'P' },
  { no: 13, name: 'Muhammad Alif Hidayat', gender: 'L' },
  { no: 14, name: 'Salsa Nabila Putri', gender: 'P' },
  { no: 15, name: 'Reza Maulana', gender: 'L' },
  { no: 16, name: 'Annisa Rahmawati', gender: 'P' },
  { no: 17, name: 'Ilham Kurniawan', gender: 'L' },
  { no: 18, name: 'Syifa Nur Aini', gender: 'P' },
  { no: 19, name: 'Farhan Akbar', gender: 'L' },
  { no: 20, name: 'Citra Lestari', gender: 'P' },
  { no: 21, name: 'Aditya Prakoso', gender: 'L' },
  { no: 22, name: 'Fitria Amelia', gender: 'P' },
  { no: 23, name: 'Arkan Dwi Saputra', gender: 'L' },
  { no: 24, name: 'Aisyah Zahira', gender: 'P' },
  { no: 25, name: 'Rizal Firmansyah', gender: 'L' },
  { no: 26, name: 'Dinda Maharani', gender: 'P' },
  { no: 27, name: 'Hafiz Al Ghifari', gender: 'L' },
  { no: 28, name: 'Putri Aprilia', gender: 'P' },
  { no: 29, name: 'Galang Ramadhan', gender: 'L' },
  { no: 30, name: 'Vania Oktaviani', gender: 'P' },
  { no: 31, name: 'Aldi Setiawan', gender: 'L' },
  { no: 32, name: 'Laila Nur Hasanah', gender: 'P' },
  { no: 33, name: 'Rendra Wijaya', gender: 'L' },
  { no: 34, name: 'Mutiara Salsabila', gender: 'P' },
  { no: 35, name: 'Zidan Maulana', gender: 'L' },
  { no: 36, name: 'Kirana Ayu Lestari', gender: 'P' },
  { no: 37, name: 'Bima Saputra', gender: 'L' },
  { no: 38, name: 'Tasya Amelia Putri', gender: 'P' },
  { no: 39, name: 'Akbar Maulana', gender: 'L' },
  { no: 40, name: 'Nadya Fitriani', gender: 'P' },
];

const RAW_KELAS_5B: RawStudentSeed[] = [
  { no: 1, name: 'Ahmad Zaki Mubarak', gender: 'L' },
  { no: 2, name: 'Fadhila Nur Azzahra', gender: 'P' },
  { no: 3, name: 'Muhammad Raihan Akmal', gender: 'L' },
  { no: 4, name: 'Salma Dwi Anjani', gender: 'P' },
  { no: 5, name: 'Rifqi Firmansyah', gender: 'L' },
  { no: 6, name: 'Aqila Zahwa Putri', gender: 'P' },
  { no: 7, name: 'Dzaky Alfaruq', gender: 'L' },
  { no: 8, name: 'Nadia Rahma Fitria', gender: 'P' },
  { no: 9, name: 'Alif Zulfikar Ramadhan', gender: 'L' },
  { no: 10, name: 'Jasmine Aulia Zahra', gender: 'P' },
  { no: 11, name: 'Muhammad Naufal Hakim', gender: 'L' },
  { no: 12, name: 'Feby Nur Laili', gender: 'P' },
  { no: 13, name: 'Andika Pratama Wijaya', gender: 'L' },
  { no: 14, name: 'Rania Khairunnisa', gender: 'P' },
  { no: 15, name: 'Faiz Muhammad Azhar', gender: 'L' },
  { no: 16, name: 'Nisa Apriliani', gender: 'P' },
  { no: 17, name: 'Dwiki Firmansyah', gender: 'L' },
  { no: 18, name: 'Amira Putri Zahira', gender: 'P' },
  { no: 19, name: 'M. Farrel Al Ghifari', gender: 'L' },
  { no: 20, name: 'Cintia Rahmadani', gender: 'P' },
  { no: 21, name: 'Arya Dimas Permana', gender: 'L' },
  { no: 22, name: 'Zahira Nur Fadilah', gender: 'P' },
  { no: 23, name: 'Muhammad Iqbal Fauzan', gender: 'L' },
  { no: 24, name: 'Shella Oktaviana', gender: 'P' },
  { no: 25, name: 'Rian Kurnia Saputra', gender: 'L' },
  { no: 26, name: 'Aqila Maharani', gender: 'P' },
  { no: 27, name: 'Fathan Abdurrahman', gender: 'L' },
  { no: 28, name: 'Dhea Puspita Sari', gender: 'P' },
  { no: 29, name: 'Wildan Maulana Hakim', gender: 'L' },
  { no: 30, name: 'Anindya Putri Laksmi', gender: 'P' },
  { no: 31, name: 'Hafiz Ramadhan Fadli', gender: 'L' },
  { no: 32, name: 'Naurah Aisyah', gender: 'P' },
  { no: 33, name: 'Deni Setiawan', gender: 'L' },
  { no: 34, name: 'Riska Amelia Putri', gender: 'P' },
  { no: 35, name: 'Muhammad Ghazi Pratama', gender: 'L' },
  { no: 36, name: 'Bella Nur Safitri', gender: 'P' },
  { no: 37, name: 'Salman Alfarizi', gender: 'L' },
  { no: 38, name: 'Vira Anggun Permatasari', gender: 'P' },
  { no: 39, name: 'Aldi Muhammad Fikri', gender: 'L' },
  { no: 40, name: 'Shakila Nur Ramadhani', gender: 'P' },
];

export const DEFAULT_GRADE5_CLASSES: ClassroomClass[] = [
  {
    id: KELAS_5A_ID,
    teacherId: 'teacher-default',
    name: 'Kelas 5A',
    grade: 'Kelas 5 SD/MI',
    academicYear: '2025/2026',
    studentCount: RAW_KELAS_5A.length,
    createdAt: '2026-08-01T08:00:00Z',
  },
  {
    id: KELAS_5B_ID,
    teacherId: 'teacher-default',
    name: 'Kelas 5B',
    grade: 'Kelas 5 SD/MI',
    academicYear: '2025/2026',
    studentCount: RAW_KELAS_5B.length,
    createdAt: '2026-08-01T08:10:00Z',
  },
];

function mapSeedToRecords(rows: RawStudentSeed[], classId: string, prefix: string): StudentRecord[] {
  return rows.map((row) => ({
    id: `${prefix}-${String(row.no).padStart(2, '0')}`,
    teacherId: 'teacher-default',
    classId,
    nickname: row.name,
    studentNumber: String(row.no).padStart(2, '0'),
    gender: row.gender,
    totalScore: 0,
    totalStars: 0,
    level: 1,
    evaluationAverage: 0,
    missionsCompleted: 0,
  }));
}

export const DEFAULT_GRADE5_STUDENTS: StudentRecord[] = [
  ...mapSeedToRecords(RAW_KELAS_5A, KELAS_5A_ID, 'stu-5a'),
  ...mapSeedToRecords(RAW_KELAS_5B, KELAS_5B_ID, 'stu-5b'),
];
