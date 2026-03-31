'use client'

import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Production, Venue } from '@/lib/types'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors, closestCorners, useDroppable, useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Plus, MoreHorizontal, FileText, Layout, BookOpen, Trash2, X, Tag, Link as LinkIcon, Calendar, MapPin, FlaskConical } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'

const COLUMNS = [
  { id: 'A escrever', label: 'A escrever', dot: 'bg-slate-300 dark:bg-slate-600' },
  { id: 'Escrevendo', label: 'Escrevendo', dot: 'bg-amber-400' },
  { id: 'Escrito (a submeter)', label: 'Escrito', dot: 'bg-purple-400' },
  { id: 'Em análise (submetido)', label: 'Em análise', dot: 'bg-blue-400' },
  { id: 'Aceito', label: 'Aceito', dot: 'bg-emerald-400' },
  { id: 'Revisando', label: 'Revisando', dot: 'bg-orange-400' },
  { id: 'Cancelado', label: 'Cancelado', dot: 'bg-red-400' },
]

export default function Home() {
  const [productions, setProductions] = useState<Production[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Production | null>(null)

  // Estados do Formulário
  const [formTitle, setFormTitle] = useState('')
  const [formAbstract, setFormAbstract] = useState('')
  const [formTheme, setFormTheme] = useState('')
  const [formMethodology, setFormMethodology] = useState('')
  const [formDoi, setFormDoi] = useState('')
  const [formDeadline, setFormDeadline] = useState('')
  const [formPubDate, setFormPubDate] = useState('')
  const [formStatus, setFormStatus] = useState('A escrever')
  const [formVenueId, setFormVenueId] = useState<number | ''>('')

  // Controle de Auto-save
  const [isSaving, setIsSaving] = useState(false)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(() => { fetchDocs() }, [])

  async function fetchDocs() {
    const [prodRes, venRes] = await Promise.all([
      supabase.from('productions').select('*, venues(*)').order('created_at', { ascending: false }),
      supabase.from('venues').select('*').order('name')
    ])

    if (prodRes.data) setProductions(prodRes.data as Production[])
    if (venRes.data) setVenues(venRes.data as Venue[])
    setLoading(false)
  }

  const selectedVenue = venues.find(v => v.id === Number(formVenueId))

  // --- LÓGICA DE AUTO-SAVE BLINDADA ---
  useEffect(() => {
    if (!editingItem) return;

    // Se o tema no banco for um array, transforma em string para comparar com o input
    const dbThemeStr = Array.isArray(editingItem.theme) ? editingItem.theme.join(', ') : (editingItem.theme || '');

    const hasChanged =
      formTitle !== editingItem.title ||
      formAbstract !== (editingItem.abstract || '') ||
      formTheme !== dbThemeStr ||
      formMethodology !== (editingItem.methodology || '') ||
      formDoi !== (editingItem.doi || '') ||
      formDeadline !== (editingItem.submission_deadline || '') ||
      formPubDate !== (editingItem.publication_date || '') ||
      Number(formVenueId || 0) !== Number(editingItem.venue_id || 0);

    if (!hasChanged) {
      setIsSaving(false);
      return;
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      if (!formTitle) return;
      setIsSaving(true);

      // Transforma a string do input "A, B" em um Array real ["A", "B"] para o Supabase
      const themeArray = formTheme ? formTheme.split(',').map(t => t.trim()).filter(Boolean) : null;

      const payload = {
        title: formTitle,
        abstract: formAbstract || null,
        theme: themeArray, // <-- Correção principal do Array aqui
        methodology: formMethodology || null,
        doi: formDoi || null,
        submission_deadline: formDeadline || null,
        publication_date: formPubDate || null,
        venue_id: formVenueId ? Number(formVenueId) : null,
        type: selectedVenue?.type || editingItem.type || 'Documento'
      };

      try {
        const { error } = await supabase.from('productions').update(payload).eq('id', editingItem.id);

        if (error) {
          console.error("Erro detalhado do Supabase:", error.message, error.details);
        } else {
          setProductions(prev => prev.map(p =>
            p.id === editingItem.id ? { ...p, ...payload, venues: selectedVenue || p.venues } as Production : p
          ));
          setEditingItem(prev => prev ? { ...prev, ...payload, venues: selectedVenue || prev.venues } : null);
        }
      } catch (err) {
        console.error("Falha na requisição:", err);
      } finally {
        setIsSaving(false);
      }
    }, 1000);

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [formTitle, formAbstract, formTheme, formMethodology, formDoi, formDeadline, formPubDate, formVenueId, selectedVenue, editingItem]);

  // --- CRIAÇÃO ---
  async function handleAddProduction(e: React.FormEvent) {
    e.preventDefault()
    if (!formTitle) return

    // Transforma para Array antes de inserir o novo também
    const themeArray = formTheme ? formTheme.split(',').map(t => t.trim()).filter(Boolean) : null;

    const payload = {
      title: formTitle,
      status: formStatus,
      abstract: formAbstract || null,
      theme: themeArray,
      methodology: formMethodology || null,
      doi: formDoi || null,
      submission_deadline: formDeadline || null,
      publication_date: formPubDate || null,
      venue_id: formVenueId ? Number(formVenueId) : null,
      type: selectedVenue?.type || 'Outro'
    }

    const { data, error } = await supabase.from('productions').insert([payload]).select('*, venues(*)')
    if (!error && data) {
      setProductions([data[0] as Production, ...productions])
      setIsCreateModalOpen(false)
      resetForm()
    } else {
      console.error("Erro ao criar:", error)
    }
  }

  async function handleDeleteProduction() {
    if (!editingItem) return
    const { error } = await supabase.from('productions').delete().eq('id', editingItem.id)
    if (!error) {
      setProductions(prev => prev.filter(p => p.id !== editingItem.id))
      setEditingItem(null)
    }
  }

  function resetForm(defaultStatus = 'A escrever') {
    setFormTitle(''); setFormAbstract(''); setFormTheme(''); setFormMethodology('');
    setFormDoi(''); setFormDeadline(''); setFormPubDate(''); setFormVenueId('');
    setFormStatus(defaultStatus);
  }

  function handleOpenCreateModal(status = 'A escrever') {
    resetForm(status);
    setIsCreateModalOpen(true);
  }

  function openEditModal(item: Production) {
    setEditingItem(item)
    setFormTitle(item.title)
    setFormAbstract(item.abstract || '')

    // Se vier do banco como Array, junta com vírgulas para mostrar no input
    const themeString = Array.isArray(item.theme) ? item.theme.join(', ') : (item.theme || '');
    setFormTheme(themeString)

    setFormMethodology(item.methodology || '')
    setFormDoi(item.doi || '')
    setFormDeadline(item.submission_deadline || '')
    setFormPubDate(item.publication_date || '')
    setFormVenueId(item.venue_id || '')
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return
    const activeId = active.id as number
    const overId = over.id as string
    let newStatus = COLUMNS.find(col => col.id === overId)?.id
    if (!newStatus) {
      const overCard = productions.find(p => p.id === Number(overId))
      if (overCard) newStatus = overCard.status
    }
    if (!newStatus || productions.find(p => p.id === activeId)?.status === newStatus) return
    setProductions(prev => prev.map(p => (p.id === activeId ? { ...p, status: newStatus as any } : p)))
    await supabase.from('productions').update({ status: newStatus }).eq('id', activeId)
  }

  if (loading) return <div className="min-h-screen bg-white dark:bg-[#09090b] flex items-center justify-center text-slate-400 text-sm font-medium">Sincronizando Ecossistema...</div>

  return (
    <main className="min-h-screen bg-white dark:bg-[#09090b] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <nav className="border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#09090b]/70 backdrop-blur-md sticky top-0 z-40 px-6 py-3 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-sm">
            <Layout size={18} className="text-white" />
          </div>
          <h1 className="text-sm font-bold tracking-tight">Jardim Digital <span className="text-slate-400 font-normal ml-1">/ Pesquisas</span></h1>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button
            onClick={() => handleOpenCreateModal('A escrever')}
            className="bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold px-4 py-1.5 rounded-md transition-all shadow-sm flex items-center gap-1.5"
          >
            <Plus size={14} /> Novo Trabalho
          </button>
        </div>
      </nav>

      <div className="p-8">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-6 overflow-x-auto pb-10">
            {COLUMNS.map((col) => (
              <DroppableColumn key={col.id} column={col} count={productions.filter(p => p.status === col.id).length} onAdd={() => handleOpenCreateModal(col.id)}>
                {productions.filter((p) => p.status === col.id).map((item) => (
                  <DraggableCard key={item.id} item={item} onEdit={() => openEditModal(item)} />
                ))}
              </DroppableColumn>
            ))}
          </div>
        </DndContext>
      </div>

      {/* MODAL */}
      {(isCreateModalOpen || editingItem) && (
        <div className="fixed inset-0 bg-slate-900/20 dark:bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-slate-800 w-full max-w-[800px] max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="sticky top-0 bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-md px-8 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center z-10">
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{editingItem ? 'Editar' : 'Nova'} Produção Intelectual</h2>
              <button onClick={() => { setIsCreateModalOpen(false); setEditingItem(null); }} className="text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={!editingItem ? handleAddProduction : (e) => e.preventDefault()} className="p-8 flex flex-col gap-8">
              <input
                autoFocus
                className="bg-transparent text-3xl font-bold w-full outline-none placeholder:text-slate-300 dark:placeholder:text-slate-800"
                placeholder="Título da Pesquisa..."
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><FlaskConical size={12} /> Método de pesquisa</label>
                  <input className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                    placeholder="Ex: Qualitativa, Revisão Sistemática..." value={formMethodology} onChange={(e) => setFormMethodology(e.target.value)} />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><LinkIcon size={12} /> DOI / Link</label>
                  <input className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                    placeholder="https://doi.org/..." value={formDoi} onChange={(e) => setFormDoi(e.target.value)} />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Tag size={12} /> Tema (Ideias relacionadas)</label>
                  <input className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                    placeholder="Ecologia do Conhecimento, Cientometria..." value={formTheme} onChange={(e) => setFormTheme(e.target.value)} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Calendar size={12} /> Deadline (Submissão)</label>
                    <input type="date" className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none text-slate-600 dark:text-slate-300 [color-scheme:light] dark:[color-scheme:dark]"
                      value={formDeadline} onChange={(e) => setFormDeadline(e.target.value)} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Calendar size={12} /> Publicação</label>
                    <input type="date" className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none text-slate-600 dark:text-slate-300 [color-scheme:light] dark:[color-scheme:dark]"
                      value={formPubDate} onChange={(e) => setFormPubDate(e.target.value)} />
                  </div>
                </div>

                <div className="col-span-1 md:col-span-2 my-2 border-t border-slate-100 dark:border-slate-800/50"></div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-500 flex items-center gap-1.5"><MapPin size={12} /> Local de Publicação</label>
                  <select
                    className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
                    value={formVenueId} onChange={(e) => setFormVenueId(e.target.value ? Number(e.target.value) : '')}
                  >
                    <option value="">Selecione a Revista ou Evento...</option>
                    {venues.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><BookOpen size={12} /> Tipo de Publicação</label>
                    <div className="bg-slate-100 dark:bg-slate-800/50 rounded-md px-3 py-1.5 text-sm text-slate-500 cursor-not-allowed border border-transparent">
                      {selectedVenue ? selectedVenue.type : 'Herdado do Local'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase text-slate-400">Qualis CAPES</label>
                    <div className="bg-slate-100 dark:bg-slate-800/50 rounded-md px-3 py-1.5 text-sm font-bold text-slate-500 cursor-not-allowed border border-transparent">
                      {selectedVenue ? (selectedVenue.qualis || 'N/A') : '-'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase text-slate-400">Observações / Resumo</label>
                <textarea
                  rows={4}
                  className="bg-slate-50 dark:bg-[#09090b] border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2 text-sm outline-none focus:border-emerald-500 text-slate-700 dark:text-slate-300 leading-relaxed resize-none"
                  placeholder="Artigo teórico base para relações ecológicas..."
                  value={formAbstract}
                  onChange={(e) => setFormAbstract(e.target.value)}
                />
              </div>

              <div className="flex justify-between items-center mt-2 pt-6 border-t border-slate-100 dark:border-slate-800">
                {editingItem ? (
                  <>
                    <button type="button" onClick={handleDeleteProduction} className="text-red-400 hover:text-red-500 text-xs font-medium flex items-center gap-1.5 transition-colors">
                      <Trash2 size={14} /> Excluir permanentemente
                    </button>
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full ${isSaving ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                      {isSaving ? 'Salvando alterações...' : 'Alterações salvas'}
                    </span>
                  </>
                ) : (
                  <>
                    <div />
                    <button type="submit" className="bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white px-8 py-2.5 rounded-lg font-bold transition-all shadow-md">
                      Criar Novo Trabalho
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

function DroppableColumn({ column, children, count, onAdd }: any) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <div ref={setNodeRef} className="w-[300px] shrink-0 flex flex-col gap-3">
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${column.dot}`} />
          <h2 className="text-[13px] font-bold text-slate-600 dark:text-slate-300">{column.label}</h2>
          <span className="text-[11px] text-slate-400 font-bold bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">{count}</span>
        </div>
        <Plus size={14} className="text-slate-300 hover:text-slate-600 dark:hover:text-slate-100 cursor-pointer transition-colors" onClick={(e) => { e.stopPropagation(); onAdd(); }} />
      </div>
      <div className={`flex flex-col gap-3 h-full min-h-[500px] rounded-xl transition-colors p-2 ${isOver ? 'bg-slate-50 dark:bg-slate-900/40' : ''}`}>
        {children}
        <button
          onClick={(e) => { e.stopPropagation(); onAdd(); }}
          className="w-full py-2 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/30 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-lg transition-all"
        >
          <Plus size={14} /> Novo Trabalho
        </button>
      </div>
    </div>
  )
}

function DraggableCard({ item, onEdit }: any) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id })
  const style = { transform: CSS.Translate.toString(transform), transition: isDragging ? 'none' : undefined }

  // Garante que o theme é lido como um Array, mesmo que venha como string do banco legadamente
  const themeArray = Array.isArray(item.theme) ? item.theme : (item.theme ? item.theme.split(',') : []);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={(e) => { if (!isDragging) onEdit() }}
      className={`bg-white dark:bg-[#18181b] border border-slate-200 dark:border-slate-800/80 p-4 rounded-xl shadow-sm group select-none touch-none active:cursor-grabbing ${isDragging ? 'opacity-40 z-50 scale-105 border-emerald-500 shadow-2xl' : 'hover:border-emerald-500/40 dark:hover:border-slate-600 transition-all cursor-grab'}`}
    >
      <h3 className="text-[14px] font-semibold text-slate-800 dark:text-slate-200 leading-snug mb-3 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">{item.title}</h3>

      {themeArray.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1">
          {themeArray.slice(0, 2).map((t: string, i: number) => (
            <span key={i} className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#09090b] text-slate-500 border border-slate-200 dark:border-slate-800/50">
              {t.trim()}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold uppercase tracking-widest bg-slate-50 dark:bg-[#09090b] px-2 py-0.5 rounded-md border border-slate-100 dark:border-slate-800/50">
            <BookOpen size={10} /> {item.venues?.type || item.type || 'Documento'}
          </div>

          {item.venues?.qualis && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${item.venues.qualis.includes('A') ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
              item.venues.qualis.includes('B') ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                'bg-slate-100 text-slate-500 dark:bg-slate-800'
              }`}>
              {item.venues.qualis}
            </span>
          )}
        </div>

        {item.submission_deadline && !['Aceito', 'Cancelado'].includes(item.status) && (
          <div className="flex items-center gap-1 text-[10px] text-orange-500 font-medium">
            <Calendar size={10} /> Deadline: {new Date(item.submission_deadline).toLocaleDateString('pt-BR')}
          </div>
        )}
      </div>
    </div>
  )
}