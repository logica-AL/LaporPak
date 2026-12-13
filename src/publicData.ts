import { createClient } from '@supabase/supabase-js'
import { exampleEntries, exampleReports, type Entry, type Report } from './reports'

type EntryRow = Omit<Entry, 'reportId' | 'createdAt'> & { report_id: string; created_at: string }

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const demoMode = !url && !key

function getPublicClient() {
  if (!url || !key) throw new Error('Konfigurasi Supabase belum lengkap.')
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

const pageSize = 200

async function fetchAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  signal: AbortSignal,
) {
  const rows: T[] = []
  for (let offset = 0; !signal.aborted; offset += pageSize) {
    const { data, error } = await fetchPage(offset, offset + pageSize - 1)
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Respons Supabase kosong.')
    rows.push(...data)
    if (data.length < pageSize) return rows
  }
  throw signal.reason
}

export interface PublicData {
  reports: Report[]
  entries: Entry[]
}

export const demoData: PublicData = { reports: exampleReports, entries: exampleEntries }

export async function loadPublicData(signal: AbortSignal): Promise<PublicData> {
  const client = getPublicClient()
  const [reports, updates] = await Promise.all([
    fetchAll<Report>((from, to) =>
      client.rpc('list_public_reports').order('code').range(from, to).abortSignal(signal), signal),
    fetchAll<EntryRow>((from, to) =>
      client.rpc('list_public_report_updates').order('created_at', { ascending: false })
        .order('id').range(from, to).abortSignal(signal), signal),
  ])
  return {
    reports,
    entries: updates.map(({ report_id, created_at, ...entry }) => ({
      ...entry, reportId: report_id, createdAt: created_at,
    })),
  }
}
