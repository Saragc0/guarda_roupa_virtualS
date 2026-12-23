import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './sara.css'
import './looks.css'
import SaraIA from './SaraIA'
import MeuPerfil from './MeuPerfil'

type Piece = {
  id: string
  name: string
  category: string
  color: string
  photo: string
  favorite: boolean
  style?: string
}

type Look = {
  id: string
  title: string
  occasion: string
  pieceIds: string[]
}

const LOOK_STORAGE = 'guarda-roupa-sara-looks-v1'
const STORAGE = 'guarda-roupa-sara-v1'
const categories = ['Blusas', 'Calças', 'Vestidos', 'Saias', 'Casacos', 'Calçados', 'Acessórios', 'Outros']
const stylesList = ['Sem especificar', 'Casual', 'Elegante', 'Trabalho', 'Festa', 'Esportivo']
const occasions = ['Dia a dia', 'Trabalho', 'Encontro', 'Festa', 'Passeio']
const climateOptions = ['Ameno', 'Quente', 'Frio']

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2))
}

function readLooks(): Look[] {
  try {
    const value = JSON.parse(localStorage.getItem(LOOK_STORAGE) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function readPieces(): Piece[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function neutral(color: string) {
  return /(^|\s|,)(preto|preta|branco|branca|bege|marrom|cinza|creme|off-white|nude)(\s|,|$)/i.test(color)
}

function propose(pieces: Piece[], occasion: string, climate: string, previous: string[]) {
  const desired = occasion === 'Trabalho' ? ['Trabalho', 'Elegante'] : occasion === 'Festa' ? ['Festa', 'Elegante'] : occasion === 'Encontro' ? ['Elegante', 'Casual'] : ['Casual', 'Esportivo']
  const score = (p: Piece) => (desired.includes(p.style || '') ? 4 : 0) + (p.favorite ? 1 : 0) + (neutral(p.color) ? 1 : 0)
  const groups = (cats: string[]) => pieces.filter(p => cats.includes(p.category)).sort((a,b) => score(b)-score(a)).slice(0,20)
  const tops = groups(['Blusas'])
  const bottoms = groups(['Calças','Saias'])
  const dresses = groups(['Vestidos'])
  const options: Piece[][] = [...dresses.map(p => [p])]
  for (const top of tops) for (const bottom of bottoms) options.push([top,bottom])
  if (!options.length) return []
  const rank = (items: Piece[]) => items.reduce((total,p) => total + score(p), 0) / items.length + (items.length === 2 && items.some(p => neutral(p.color)) ? 1 : 0)
  options.sort((a,b) => rank(b)-rank(a))
  const baseIds = previous.filter(id => pieces.some(p => p.id === id && ['Blusas','Calças','Saias','Vestidos'].includes(p.category)))
  const distinct = options.filter(items => items.length !== baseIds.length || !items.every(p => baseIds.includes(p.id)))
  const candidates = distinct.length ? distinct : options
  const topChoices = candidates.slice(0, Math.min(4, candidates.length))
  const chosen = [...topChoices[Math.floor(Math.random()*topChoices.length)]]
  for (const group of [...(climate === 'Frio' ? ['Casacos'] : []), 'Calçados','Acessórios']) {
    const item = groups([group])[0]
    if (item) chosen.push(item)
  }
  return chosen.map(p => p.id)
}

function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const scale = Math.min(1, 1000 / Math.max(image.width, image.height))
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas indisponível')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.76))
      } catch (error) {
        reject(error)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível abrir a imagem.'))
    }
    image.src = url
  })
}
export default function App() {
  const [pieces, setPieces] = useState<Piece[]>(readPieces)
  const [looks, setLooks] = useState<Look[]>(readLooks)
  const [page, setPage] = useState<'closet' | 'looks'>('closet')
  const [editing, setEditing] = useState<string | null>(null)
  const [pieceStyle, setPieceStyle] = useState(stylesList[0])
  const [occasion, setOccasion] = useState(occasions[0])
  const [climate, setClimate] = useState(climateOptions[0])
  const [selected, setSelected] = useState<string[]>([])
  const [lookName, setLookName] = useState('')
  const [lookMessage, setLookMessage] = useState('')
  const chosenPieces = selected.map(id => pieces.find(p => p.id === id)).filter((p): p is Piece => Boolean(p))
  const liveLooks = looks.filter(l => l.pieceIds.every(id => pieces.some(p => p.id === id)))
  const [category, setCategory] = useState('Todas')
  const [search, setSearch] = useState('')
  const [favoriteOnly, setFavoriteOnly] = useState(false)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [pieceCategory, setPieceCategory] = useState(categories[0])
  const [color, setColor] = useState('')
  const [photo, setPhoto] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) nameInput.current?.focus()
  }, [open])

  const visible = useMemo(() => pieces.filter(piece => {
    const query = search.trim().toLocaleLowerCase('pt-BR')
    const text = [piece.name, piece.color, piece.category].join(' ').toLocaleLowerCase('pt-BR')
    return (category === 'Todas' || piece.category === category) &&
      (!favoriteOnly || piece.favorite) && text.includes(query)
  }), [pieces, category, favoriteOnly, search])

  function commit(next: Piece[]) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next))
      setPieces(next)
      return true
    } catch {
      setMessage('O armazenamento do navegador está cheio ou indisponível.')
      return false
    }
  }

  function addPiece() {
    setEditing(null)
    setPieceStyle(stylesList[0])
    setName('')
    setPieceCategory(categories[0])
    setColor('')
    setPhoto('')
    setMessage('')
    setOpen(true)
  }

  function editPiece(piece: Piece) {
    setEditing(piece.id)
    setName(piece.name)
    setPieceCategory(piece.category)
    setColor(piece.color)
    setPieceStyle(piece.style || stylesList[0])
    setPhoto(piece.photo)
    setMessage('')
    setOpen(true)
  }

  function commitLooks(next: Look[]) {
    try {
      localStorage.setItem(LOOK_STORAGE, JSON.stringify(next))
      setLooks(next)
      return true
    } catch {
      setLookMessage('Não foi possível salvar seus looks.')
      return false
    }
  }

  function generate() {
    const ids = propose(pieces, occasion, climate, selected)
    setSelected(ids)
    setLookName('')
    setLookMessage(ids.length ? 'Combinação sugerida com base nas categorias, estilos e cores.' : 'Cadastre uma blusa e uma calça ou saia, ou um vestido.')
  }

  function togglePiece(id: string) {
    setSelected(current => current.includes(id) ? current.filter(p => p !== id) : [...current, id])
    setLookMessage('')
  }

  function saveLook() {
    if (!chosenPieces.length) {
      setLookMessage('Selecione pelo menos uma peça.')
      return
    }
    const ids = chosenPieces.map(p => p.id)
    if (commitLooks([{ id: newId(), title: lookName.trim() || 'Look para ' + occasion.toLowerCase(), occasion, pieceIds: ids }, ...liveLooks])) {
      setLookMessage('Look salvo!')
      setLookName('')
    }
  }

  function removePiece(piece: Piece) {
    if (!window.confirm('Remover esta peça? Looks que incluem esta peça deixarão de aparecer.')) return
    if (commit(pieces.filter(p => p.id !== piece.id))) {
      setSelected(ids => ids.filter(id => id !== piece.id))
      commitLooks(looks.filter(l => !l.pieceIds.includes(piece.id)))
    }
  }

  async function selectPhoto(file?: File) {
    if (!file) return
    setBusy(true)
    setMessage('')
    try {
      setPhoto(await resizePhoto(file))
    } catch {
      setMessage('Não consegui abrir esta foto. Tente JPG ou PNG.')
    } finally {
      setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !photo || busy) {
      setMessage('Preencha o nome e selecione uma foto.')
      return
    }
    const item: Piece = {
      id: editing || newId(),
      name: name.trim(),
      category: pieceCategory,
      color: color.trim(),
      photo,
      favorite: pieces.find(p => p.id === editing)?.favorite ?? false,
      style: pieceStyle
    }
    const next = editing ? pieces.map(p => p.id === editing ? item : p) : [item, ...pieces]
    if (commit(next)) {
      setOpen(false)
      setCategory('Todas')
      setFavoriteOnly(false)
      setSearch('')
      setMessage('')
    }
  }
    return (
    <div className="sara-app" lang="pt-BR" translate="no">
      <header className="sara-header">
        <div className="brand">
          <span className="brand-mark">S</span>
          <div><strong>Sara</strong><small>GUARDA-ROUPA IA</small></div>
        </div>
        <button className="primary" onClick={addPiece}>＋ Nova peça</button>
      </header>

      <nav className="main-nav">
        <button className={page === 'closet' ? 'nav-current' : ''} onClick={() => setPage('closet')}>Meu closet</button>
        <button className={page === 'looks' ? 'nav-current' : ''} onClick={() => setPage('looks')}>Montar looks</button>
        <button onClick={() => document.getElementById('consultora-ia')?.scrollIntoView({behavior: 'smooth'})}>
        ✧ Consultora IA
      </button>
      </nav>

      <main className="sara-main">
        {page === 'closet' ? <>
          <section className="welcome">
            <div>
              <p className="eyebrow">SEU ESTILO, DO SEU JEITO</p>
              <h1>Olá, Sara.</h1>
              <p>Descubra novas possibilidades nas roupas que você já tem.</p>
              <div className="welcome-actions">
                <button className="light-button" onClick={addPiece}>Adicionar ao meu closet ↗</button>
                <button className="light-button" onClick={() => setPage('looks')}>Montar um look ✧</button>
              </div>
            </div>
            <div className="welcome-stats">
              <div><span>{pieces.length}</span><small>Peças no closet</small></div>
              <div><span>{pieces.filter(p => p.favorite).length}</span><small>Favoritas</small></div>
            </div>
          </section>

          <section className="closet">
            <div className="section-heading">
              <div>
                <h2>Meu guarda-roupa</h2>
                <p>Organize as suas peças e encontre o que procura.</p>
              </div>
              <button className={favoriteOnly ? 'outline active' : 'outline'} onClick={() => setFavoriteOnly(!favoriteOnly)}>♡ Favoritas</button>
            </div>

            <label className="search">
              <span>⌕</span>
              <input placeholder="Buscar por nome, cor ou categoria..." value={search} onChange={e => setSearch(e.target.value)} />
            </label>

            <nav className="chips">
              {['Todas', ...categories].map(item =>
                <button key={item} className={category === item ? 'chip selected' : 'chip'} onClick={() => setCategory(item)}>{item}</button>
              )}
            </nav>

            {!open && message && <p className="error">{message}</p>}

            {visible.length === 0 ? <div className="empty">
              <div className="empty-symbol">✧</div>
              <h3>{pieces.length ? 'Nenhuma peça encontrada' : 'Seu closet começa aqui'}</h3>
              <p>{pieces.length ? 'Experimente outra categoria ou busca.' : 'Adicione sua primeira peça.'}</p>
              {pieces.length ?
                <button className="outline" onClick={() => { setSearch(''); setCategory('Todas'); setFavoriteOnly(false) }}>Limpar filtros</button> :
                <button className="primary" onClick={addPiece}>Adicionar primeira peça</button>}
            </div> : <div className="piece-grid">
              {visible.map(piece => <article className="piece" key={piece.id}>
                <div className="piece-photo">
                  <img src={piece.photo} alt={piece.name} />
                  <button className="favorite" onClick={() => commit(pieces.map(p => p.id === piece.id ? { ...p, favorite: !p.favorite } : p))}>{piece.favorite ? '♥' : '♡'}</button>
                </div>
                <div className="piece-body">
                  <small>{piece.category}{piece.color ? ' · ' + piece.color : ''}</small>
                  <h3>{piece.name}</h3>
                  <div className="piece-actions">
                    <button className="edit" onClick={() => editPiece(piece)}>Editar</button>
                    <button className="delete" onClick={() => removePiece(piece)}>Excluir peça</button>
                  </div>
                </div>
              </article>)}
            </div>}
          </section>
        </> : <section className="looks-page">
          <div className="looks-intro">
            <div>
              <h1>Monte seu look.</h1>
              <p>Combine as peças do seu guarda-roupa para cada ocasião.</p>
            </div>
            <button className="outline" onClick={() => setPage('closet')}>Voltar ao closet</button>
          </div>

          <div className="look-workspace">
            <section className="look-panel">
              <h2>Sua ocasião</h2>
              <label>Onde você vai?
                <select value={occasion} onChange={e => setOccasion(e.target.value)}>
                  {occasions.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
              <label>Como está o clima?
                <select value={climate} onChange={e => setClimate(e.target.value)}>
                  {climateOptions.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
              <button className="primary" onClick={generate}>✧ Sugerir combinação</button>
              <p className="fine">Sugestões por regras de estilo, ainda sem IA.</p>
              <div className="look-separator"/>
              <h2>Escolha suas peças</h2>
              <div className="picker">
                {pieces.map(p =>
                  <button className={selected.includes(p.id) ? 'pick selected-pick' : 'pick'} key={p.id} onClick={() => togglePiece(p.id)}>
                    <img src={p.photo} alt={p.name} style={{width:52,height:64,objectFit:'contain'}} />
                    <span>{p.name}<small>{p.category}</small></span>
                    <b>{selected.includes(p.id) ? '✓' : '+'}</b>
                  </button>
                )}
              </div>
            </section>
                        <section className="look-canvas">
              <div className="section-heading">
                <h2>Seu look</h2>
                {chosenPieces.length > 0 && <button className="outline" onClick={() => {setSelected([]);setLookMessage('')}}>Limpar</button>}
              </div>

              {chosenPieces.length ? <div className="outfit-grid">
                {chosenPieces.map(p => <article key={p.id}>
                  <img src={p.photo} alt={p.name}/>
                  <p>{p.name}</p>
                </article>)}
              </div> : <div className="empty look-empty">
                <div className="empty-symbol">✧</div>
                <h3>Uma combinação só sua</h3>
                <p>Escolha suas peças ou receba uma sugestão.</p>
              </div>}

              {lookMessage && <p className="look-message">{lookMessage}</p>}
              <label className="look-name">Nome do look
                <input maxLength={70} placeholder="Ex.: Almoço de domingo" value={lookName} onChange={e => setLookName(e.target.value)}/>
              </label>
              <button className="primary save-button" onClick={saveLook} disabled={!chosenPieces.length}>Salvar meu look</button>
            </section>
          </div>

          <section className="saved-looks">
            <div className="section-heading">
              <div>
                <h2>Meus looks salvos</h2>
                <p>Reutilize suas combinações favoritas.</p>
              </div>
            </div>

            {liveLooks.length ? <div className="saved-grid">
              {liveLooks.map(l => <article className="saved-look" key={l.id}>
                <div className="saved-photos">
                  {l.pieceIds.map(id => pieces.find(p => p.id === id)).filter((p): p is Piece => Boolean(p)).slice(0,4).map(p =>
                    <img key={p.id} src={p.photo} alt={p.name}/>
                  )}
                </div>
                <div className="piece-body">
                  <small>{l.occasion}</small>
                  <h3>{l.title}</h3>
                  <div className="piece-actions">
                    <button className="edit" onClick={() => {
                      setSelected(l.pieceIds)
                      setOccasion(l.occasion)
                      setLookName(l.title)
                      setLookMessage('')
                      window.scrollTo({top:0,behavior:'smooth'})
                    }}>Reabrir</button>
                    <button className="delete" onClick={() => {
                      if(window.confirm('Excluir este look?'))
                        commitLooks(liveLooks.filter(x => x.id !== l.id))
                    }}>Excluir</button>
                  </div>
                </div>
              </article>)}
            </div> : <p className="fine">Seus looks aparecerão aqui depois de salvos.</p>}
          </section>
        </section>}
        <MeuPerfil pieces={pieces} />
        <SaraIA pieces={pieces} />
        </main>
      

      <footer className="sara-footer">Sara · Seu guarda-roupa digital</footer>

      {open && <div className="modal-backdrop" onClick={() => {if (!busy) setOpen(false)}}>
        <section className="modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
          <div className="section-heading">
            <h2>{editing ? 'Editar peça' : 'Nova peça'}</h2>
            <button className="close" onClick={() => setOpen(false)} disabled={busy}>×</button>
          </div>
          <form onSubmit={save}>
            <label className="upload">
              {photo ? <img src={photo} alt="Prévia da peça"/> : <>
                <span>＋</span>
                <strong>{busy ? 'Preparando foto...' : 'Adicionar fotografia'}</strong>
                <small>JPG ou PNG</small>
              </>}
              <input type="file" accept="image/*" disabled={busy} onChange={e => {void selectPhoto(e.target.files?.[0])}}/>
            </label>
            <label>Nome da peça
              <input ref={nameInput} required maxLength={70} placeholder="Ex.: Camisa de linho" value={name} onChange={e => setName(e.target.value)}/>
            </label>
            <div className="form-grid">
              <label>Categoria
                <select value={pieceCategory} onChange={e => setPieceCategory(e.target.value)}>
                  {categories.map(item => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label>Cor
                <input maxLength={40} placeholder="Ex.: Bege" value={color} onChange={e => setColor(e.target.value)}/>
              </label>
            </div>
            <label>Estilo
              <select value={pieceStyle} onChange={e => setPieceStyle(e.target.value)}>
                {stylesList.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
            {message && <p className="error">{message}</p>}
            <button className="primary save-button" type="submit" disabled={busy}>{editing ? 'Salvar alterações' : 'Salvar no guarda-roupa'}</button>
          </form>
        </section>
      </div>}
    </div>
  )
}