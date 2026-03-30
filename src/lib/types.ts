export type Production = {
    id: number
    created_at: string
    user_id: string
    title: string
    status: 'A escrever' | 'Escrevendo' | 'Escrito (a submeter)' | 'Em análise (submetido)' | 'Aceito' | 'Revisando' | 'Cancelado'
    type: string
    theme: string | string[]
    abstract: string | null
}