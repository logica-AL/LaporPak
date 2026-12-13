import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const demoMode = !url && !key
export const supabase = url && key && /^https?:\/\//i.test(url) ? createClient(url, key) : null
