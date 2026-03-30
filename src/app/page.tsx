'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Production } from '@/lib/types'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors, closestCorners, useDroppable, useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Plus, MoreHorizontal, FileText, Layout, BookOpen, Trash2, X } from 'lucide-react'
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
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Production | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formType, setFormType] = useState('Artigo')
  const [formAbstract, setFormAbstract] = useState('')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(() => { fetchDocs() }, [])

  async function fetchDocs() {
    const { data } = await supabase.from('productions').select('*').order('created_at', { ascending: false })
    if (data) setProductions(data as Production[])
    setLoading(false)
  }

  async function handleAddProduction(e: React.FormEvent) {
    e.preventDefault()
    if (!formTitle) return
    const { data, error } = await supabase.from('productions').insert([{ title: formTitle, type: formType, status: 'A escrever' }]).select()
    if (!error && data) {
      setProductions([data[0] as Production, ...productions])
      setIsCreateModalOpen(false)
      resetForm()
    }
  }

  async function handleUpdateProduction(e: React.FormEvent) {
    e.preventDefault()
    if (!editingItem) return
    const { error } = await supabase.from('productions').update({ title: formTitle, type: formType, abstract: formAbstract }).eq('id', editingItem.id)
    if (!error) {
      setProductions(prev => prev.map(p => p.id === editingItem.id ? { ...p, title: formTitle, type: formType, abstract: formAbstract } : p))
      setEditingItem(null)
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

  function resetForm() { setFormTitle(''); setFormType('Artigo'); setFormAbstract('') }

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

  if (loading) return <div className="min-h-screen bg-white dark:bg-[#09090b] flex items-center justify-center text-slate-400 text-sm font-medium">Sincronizando...</div>

  return (
    <main className="min-h-screen bg-white dark:bg-[#09090b] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      {/* NAVBAR */}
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
            onClick={() => { resetForm(); setIsCreateModalOpen(true); }}
            className="bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold px-4 py-1.5 rounded-md transition-all shadow-sm"
          >
            Novo Trabalho
          </button>
        </div>
      </nav>

      {/* KANBAN BOARD */}
      <div className="p-8">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-6 overflow-x-auto pb-10">
            {COLUMNS.map((col) => (
              <DroppableColumn key={col.id} column={col} count={productions.filter(p => p.status === col.id).length}>
                {productions.filter((p) => p.status === col.id).map((item) => (
                  <DraggableCard
                    key={item.id}
                    item={item}
                    onEdit={() => {
                      setEditingItem(item);
                      setFormTitle(item.title);
                      setFormType(item.type);
                      setFormAbstract(item.abstract || '');
                    }}
                  />
                ))}
              </DroppableColumn>
            ))}
          </div>
        </DndContext>
      </div>

      {/* MODAL */}
      {(isCreateModalOpen || editingItem) && (
        <div className="fixed inset-0 bg-slate-900/20 dark:bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-slate-800 w-full max-w-[550px] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{editingItem ? 'Editar' : 'Novo'} Trabalho</h2>
              <button onClick={() => { setIsCreateModalOpen(false); setEditingItem(null); }} className="text-slate-400 hover:text-slate-900 dark:hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={editingItem ? handleUpdateProduction : handleAddProduction} className="p-8 flex flex-col gap-6">
              <input
                autoFocus
                className="bg-transparent text-2xl font-bold w-full outline-none placeholder:text-slate-200 dark:placeholder:text-slate-800"
                placeholder="Título da pesquisa"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />

              <div className="flex items-center gap-4 text-sm text-slate-500 border-y border-slate-50 dark:border-slate-800/50 py-4">
                <div className="flex items-center gap-2 min-w-[80px]"><BookOpen size={14} /> Tipo</div>
                <select
                  className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-md cursor-pointer outline-none text-slate-900 dark:text-slate-200"
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                >
                  <option value="Artigo">Artigo</option>
                  <option value="Tese">Tese/Dissertação</option>
                  <option value="Projeto">Projeto</option>
                </select>
              </div>

              <textarea
                rows={5}
                className="bg-transparent w-full outline-none text-slate-600 dark:text-slate-300 leading-relaxed resize-none placeholder:text-slate-200 dark:placeholder:text-slate-800"
                placeholder="Resumo acadêmico..."
                value={formAbstract}
                onChange={(e) => setFormAbstract(e.target.value)}
              />

              <div className="flex justify-between items-center mt-4">
                {editingItem ? (
                  <button type="button" onClick={handleDeleteProduction} className="text-red-400 hover:text-red-500 text-xs font-medium flex items-center gap-1.5">
                    <Trash2 size={14} /> Excluir
                  </button>
                ) : <div />}
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2 rounded-lg font-bold transition-all shadow-md">
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

function DroppableColumn({ column, children, count }: any) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <div ref={setNodeRef} className="w-[280px] shrink-0 flex flex-col gap-3">
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${column.dot}`} />
          <h2 className="text-[13px] font-bold text-slate-600 dark:text-slate-400">{column.label}</h2>
          <span className="text-[11px] text-slate-400 font-bold bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">{count}</span>
        </div>
        <Plus size={14} className="text-slate-300 hover:text-slate-600 cursor-pointer transition-colors" />
      </div>
      <div className={`flex flex-col gap-3 h-full min-h-[500px] rounded-xl transition-colors p-2 ${isOver ? 'bg-slate-50 dark:bg-slate-900/50' : ''}`}>
        {children}
      </div>
    </div>
  )
}

function DraggableCard({ item, onEdit }: any) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id })
  const style = { transform: CSS.Translate.toString(transform), transition: isDragging ? 'none' : undefined }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={(e) => { if (!isDragging) onEdit() }}
      className={`bg-white dark:bg-[#18181b] border border-slate-200 dark:border-slate-800 p-4 rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.05)] group select-none touch-none active:cursor-grabbing ${isDragging ? 'opacity-40 z-50 scale-105 border-emerald-500 shadow-2xl' : 'hover:border-emerald-500/40 dark:hover:border-slate-600 transition-all cursor-grab'}`}
    >
      <h3 className="text-[14px] font-semibold text-slate-800 dark:text-slate-200 leading-tight group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">{item.title}</h3>
      <div className="mt-4 flex items-center gap-2">
        <div className="flex items-center gap-1 text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest bg-slate-50 dark:bg-slate-800/50 px-2 py-0.5 rounded-md border border-slate-100 dark:border-slate-800">
          <FileText size={10} /> {item.type}
        </div>
        {item.abstract && <div className="w-1 h-1 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />}
      </div>
    </div>
  )
}