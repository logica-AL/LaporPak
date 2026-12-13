import type { Status } from './reports'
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
  const { data, error } = await api().rpc('find_similar_reports', {
    p_category_id: category, p_latitude: coordinates.latitude, p_longitude: coordinates.longitude,
  })
  if (error) throw error
  return (data ?? []) as Candidate[]
}

export function photoError(file: File) {
  if (!fileExtensions[file.type]) return 'Pilih foto JPG, PNG, atau WebP.'
  if (!file.size || file.size > maxPhotoSize) return 'Foto wajib berisi gambar dan maksimal 5 MB.'
  return ''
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

export async function reportPhotos(reportId: string) {
  const { data, error } = await api().rpc('get_public_report_photos', { p_report_id: reportId })
  if (error || !data?.length) return {}
  const rows = data as { entry_id: string; photo_path: string }[]
  const byPath = new Map(rows.map((row) => [row.photo_path, row.entry_id]))
  const { data: images } = await api().storage.from(photoBucket).createSignedUrls([...byPath.keys()], 600)
  const byEntry: Record<string, string> = {}
  for (const image of images ?? []) {
    const entry = image.path ? byPath.get(image.path) : undefined
    if (entry && image.signedUrl) byEntry[entry] = image.signedUrl
  }
  return byEntry
}
