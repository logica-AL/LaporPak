import type { StaffNextStatus, Status } from './reports'
import { supabase } from './supabase'

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface DraftFields {
  category: number
  title: string
  location: string
  note: string
}

export interface ReportCategory {
  id: number
  name: string
}

export interface Candidate {
  id: string
  code: string
  title: string
  location: string
  status: Status
  distance_m: number
  residents: number
  photoUrl?: string
}

const fileExtensions: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
}
const maxPhotoSize = 5 * 1024 * 1024
const photoBucket = 'report-photos'

function api() {
  if (!supabase) throw new Error('Hubungkan Supabase untuk membuat aduan.')
  return supabase
}

export async function reportCategories(signal: AbortSignal) {
  const { data, error } = await api().rpc('list_report_categories').abortSignal(signal)
  if (error) throw error
  return (data ?? []) as ReportCategory[]
}

export async function findCandidates(category: number, coordinates: Coordinates) {
  const { data, error } = await api().rpc('find_similar_report_cards', {
    p_category_id: category, p_latitude: coordinates.latitude, p_longitude: coordinates.longitude,
  })
  if (error) throw error
  const rows = (data ?? []) as (Omit<Candidate, 'photoUrl'> & { photo_path: string | null })[]
  const paths = [...new Set(rows.flatMap(({ photo_path }) => photo_path ? [photo_path] : []))]
  const images = paths.length ? await signedReportPhotos(paths).catch(() => new Map<string, string>()) : new Map<string, string>()
  return rows.map(({ photo_path, ...report }) => ({ ...report, photoUrl: photo_path ? images.get(photo_path) : undefined }))
}

export function photoError(file: File) {
  if (!fileExtensions[file.type]) return 'Pilih foto JPG, PNG, atau WebP.'
  if (!file.size || file.size > maxPhotoSize) return 'Foto wajib berisi gambar dan maksimal 5 MB.'
  return ''
}

export async function prepareReportPhoto(file: File): Promise<File> {
  if (!photoError(file)) return file

  const readablePhoto = fileExtensions[file.type] || /^image\/(heic|heif)$/.test(file.type)
    || (!file.type && /\.(jpe?g|png|webp|hei[cf])$/i.test(file.name))
  if (!file.size || !readablePhoto) throw new Error('Pilih foto JPG, PNG, atau WebP.')

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Canvas tidak tersedia.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    if (!blob) throw new Error('Konversi foto gagal.')
    const normalized = new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: blob.type })
    if (photoError(normalized)) throw new Error('Hasil konversi tidak valid.')
    return normalized
  } catch {
    throw new Error('Foto belum bisa diproses. Coba ambil ulang atau pilih file JPG, PNG, atau WebP di bawah 5 MB.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function newPhotoPath(file: File) {
  return `${crypto.randomUUID()}.${fileExtensions[file.type]}`
}

export async function uploadPhoto(file: File, path: string) {
  const { error } = await api().storage.from(photoBucket).upload(path, file, { contentType: file.type })
  if (!error) return
  // A previous request may have succeeded before the client received the response.
  const uploaded = await api().storage.from(photoBucket).info(path)
  if (!uploaded.data || uploaded.error) throw error
}

export async function createReport(draft: DraftFields, point: Coordinates, photo: string, allowNearby: boolean) {
  const { data, error } = await api().rpc('create_resident_report', {
    p_category_id: draft.category, p_title: draft.title, p_location: draft.location, p_note: draft.note,
    p_photo: photo, p_latitude: point.latitude, p_longitude: point.longitude, p_allow_nearby: allowNearby,
  })
  if (error) throw error
  return data as string
}

export async function addReportUpdate(reportId: string, note: string, photo: string) {
  const { data, error } = await api().rpc('add_resident_report_update', {
    p_report_id: reportId, p_note: note, p_photo: photo,
  })
  if (error) throw error
  return data as string
}

export async function advanceReportAsStaff(reportId: string, status: StaffNextStatus, note: string, photo: string) {
  const { data, error } = await api().rpc('advance_report_as_staff', {
    p_report_id: reportId, p_next_status: status, p_note: note, p_photo: photo,
  })
  if (error) throw error
  return data as string
}

async function signedReportPhotos(paths: string[]) {
  const { data } = await api().storage.from(photoBucket).createSignedUrls(paths, 600)
  return new Map((data ?? []).flatMap(({ path, signedUrl }) => path && signedUrl ? [[path, signedUrl]] : []))
}

export async function reportPhotos(reportId: string) {
  return reportPhotoPreviews(new Map([[reportId, null]]))
}

export async function reportPhotoPreviews(reports: ReadonlyMap<string, ReadonlySet<string> | null>) {
  if (!supabase || !reports.size) return {}
  const rows = await Promise.all([...reports].map(async ([reportId, entries]) => {
    const { data, error } = await api().rpc('get_public_report_photos', { p_report_id: reportId })
    if (error || !data) return []
    return (data as { entry_id: string; photo_path: string }[])
      .filter((row) => !entries || entries.has(row.entry_id))
  }))
  const byPath = new Map(rows.flat().map((row) => [row.photo_path, row.entry_id]))
  if (!byPath.size) return {}
  const images = await signedReportPhotos([...byPath.keys()])
  const byEntry: Record<string, string> = {}
  for (const [path, url] of images) {
    const entry = byPath.get(path)
    if (entry) byEntry[entry] = url
  }
  return byEntry
}
