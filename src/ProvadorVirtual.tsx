import { useState } from 'react'
import './provador.css'

export type PecaProvador = {
  id: string
  name: string
  category: string
  photo: string
}

type Props = {
  foto: string
  pieces: PecaProvador[]
}

const categorias: Record<string, string> = {
  Blusas: 'tops',
  Casacos: 'tops',
  Calças: 'bottoms',
  Saias: 'bottoms',
  Vestidos: 'one-pieces'
}

export default function ProvadorVirtual({ foto, pieces }: Props) {
  const [selecionada, setSelecionada] = useState('')
  const [tipo, setTipo] = useState('model')
  const [consentimento, setConsentimento] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [imagem, setImagem] = useState('')
  const [mensagem, setMensagem] = useState('')

  const disponiveis = pieces.filter(p => categorias[p.category])
  const peca = disponiveis.find(p => p.id === selecionada)
    async function experimentar() {
    if (!foto || !peca || !consentimento || ocupado) return

    setOcupado(true)
    setImagem('')
    setMensagem('A IA está preparando seu look. Aguarde...')

    try {
      const resposta = await fetch(
        'http://127.0.0.1:3001/api/provador',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            person: foto,
            garment: peca.photo,
            category: categorias[peca.category],
            photoType: tipo
          })
        }
      )

      const dados = await resposta.json()

      if (!resposta.ok) throw new Error(dados.error)

      setImagem(dados.image)
      setMensagem('Seu look está pronto!')
    } catch (erro) {
      setMensagem(
        erro instanceof Error ? erro.message : 'Erro na geração'
      )
    } finally {
      setOcupado(false)
    }
  }
    return (
    <section className="provador-virtual">
      <h2>Meu provador virtual</h2>
      <p>Descubra como suas roupas ficam em você.</p>

      <label>Escolha uma peça do seu guarda-roupa</label>

      <select
        value={selecionada}
        disabled={ocupado}
        onChange={e => {
          setSelecionada(e.target.value)
          setImagem('')
        }}
      >
        <option value="">Selecione uma peça</option>
        {disponiveis.map(p => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>

      <label>Como a roupa foi fotografada?</label>

      <select value={tipo} disabled={ocupado}
        onChange={e => {
          setTipo(e.target.value)
          setImagem('')
        }}>
        <option value="model">Vestida em uma pessoa</option>
        <option value="flat-lay">Fotografada separadamente</option>
      </select>
            <div className="provador-imagens">
        <div>
          <h3>Minha foto</h3>
          {foto ? <img src={foto} alt="Minha foto" />
            : <span>Adicione sua foto no perfil</span>}
        </div>

        <div>
          <h3>Minha peça</h3>
          {peca ? <img src={peca.photo} alt={peca.name} />
            : <span>Escolha uma roupa</span>}
        </div>

        <div>
          <h3>Resultado</h3>
          {imagem ? <img src={imagem} alt="Look gerado pela IA" />
            : <span>Seu novo look aparecerá aqui</span>}
        </div>
      </div>

      <label className="provador-consentimento">
        <input type="checkbox" checked={consentimento}
          onChange={e => setConsentimento(e.target.checked)} />
        Autorizo o envio destas fotos ao serviço externo
        FASHN no Hugging Face para gerar a simulação.
      </label>

      <button className="provador-botao"
        onClick={experimentar}
        disabled={!foto || !peca || !consentimento || ocupado}>
        {ocupado ? 'Preparando seu look...' : '✧ Experimentar em mim'}
      </button>

      <p role="status">{mensagem}</p>
    </section>
  )
}