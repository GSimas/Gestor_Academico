export type Venue = {
    id: number;
    created_at: string;
    name: string;
    type: string;
    qualis: string;
}

export type Production = {
    id: number;
    created_at: string;
    user_id: string;
    title: string;
    status: 'A escrever' | 'Escrevendo' | 'Escrito (a submeter)' | 'Em análise (submetido)' | 'Aceito' | 'Revisando' | 'Cancelado';
    type: string;
    theme: string | null;
    abstract: string | null;
    doi: string | null;
    submission_deadline: string | null;
    publication_date: string | null;
    methodology: string | null;
    venue_id: number | null;
    venues?: Venue | null; // Essa é a ponte mágica criada pelo Supabase
}