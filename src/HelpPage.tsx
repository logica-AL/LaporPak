import { Link } from 'react-router-dom'
import { AccountShell } from './AccountPages'

const questions = [
  {
    question: 'Apa itu Lapor Pak?',
    answer: 'Lapor Pak membantu warga melaporkan kerusakan jalan dan fasilitas umum di Surabaya. Lewat peta dan jurnal, warga bisa melihat lokasi aduan serta perkembangan penanganannya.',
  },
  {
    question: 'Apa saja yang bisa dilaporkan?',
    answer: 'Pilih Jalan untuk kerusakan seperti jalan berlubang, Fasilitas Umum untuk kerusakan seperti lampu jalan atau taman, atau Lainnya jika kasusnya di luar dua kategori itu.',
  },
  {
    question: 'Bagaimana cara membuat laporan?',
    answer: 'Masuk dengan akun warga, lalu pilih Lapor Kerusakan. Geser peta sampai penanda berada di lokasi kerusakan. Setelah lokasi dikonfirmasi, isi kategori, judul, nama jalan atau area, dan deskripsi. Lampirkan satu foto kondisi, lalu pilih Kirim laporan.',
  },
  {
    question: 'Apa yang harus dilakukan jika ada laporan serupa?',
    answer: 'Buka kandidat dan periksa lokasinya. Jika kerusakannya sama, pilih Tambahkan Update ke Laporan Ini agar foto dan catatan masuk ke jurnal yang sudah ada. Jika kerusakannya berbeda, pilih Tetap Buat Laporan Baru.',
  },
  {
    question: 'Bagaimana cara memantau status laporan?',
    answer: 'Buka Peta atau Aduan, pilih laporan, lalu buka jurnalnya. Belum Ada Tindakan berarti laporan belum mulai ditangani, Proses berarti pekerjaan sedang berlangsung, dan Diselesaikan berarti petugas sudah mencatat hasilnya. Peta dan jurnal publik bisa dibuka tanpa masuk.',
  },
  {
    question: 'Di mana laporan dan update yang pernah saya kirim?',
    answer: 'Masuk sebagai warga, buka Saya, lalu pilih Kontribusi Saya. Kamu bisa mengubah catatan atau menghapus update tambahan milikmu selama laporan masih aktif. Laporan awal dan kontribusi pada laporan yang sudah selesai tetap bisa dilihat.',
  },
  {
    question: 'Kenapa kamera atau foto saya tidak bisa dipakai?',
    answer: 'Untuk Ambil foto, izinkan akses kamera di browser dan gunakan alamat HTTPS atau localhost. Jika kamera tidak tersedia, pilih foto JPG, PNG, atau WebP dari galeri. Foto disiapkan dengan batas 5 MB sebelum dikirim.',
  },
] as const

export default function HelpPage() {
  return <AccountShell title="Bantuan & FAQ">
    <div className="faq-list">
      {questions.map(({ question, answer }) => <details className="card faq-item" key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}
    </div>
    <Link className="primary-action faq-cta" to="/lapor">Buat laporan</Link>
  </AccountShell>
}
