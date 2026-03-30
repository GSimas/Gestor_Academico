import { createClient } from '@supabase/supabase-js'

// Estas variáveis buscam os valores que você colocou no .env.local
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// O 'supabase' exportado aqui será usado em todo o seu app para falar com o banco
export const supabase = createClient(supabaseUrl, supabaseAnonKey)