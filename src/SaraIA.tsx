import { useState } from 'react'
import './sara-ia.css'

type Piece = {
  name: string
  category: string
  color: string
  style?: string
}

type Message = {
  role: 'user' | 'assistant'
  text: string
}

export default function SaraIA({ pieces }: { pieces: Piece[] }) {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Olá, Sara! Sou sua consultora pessoal de moda. Vamos montar looks incríveis usando as roupas que você já possui?'
    }
  ])

  async function send() {
    const text = question.trim()
    if (!text || loading) return

    const history = messages.slice(-3)
      .map(m => m.role + ': ' + m.text)
      .join('\n').slice(-450)

    setMessages(prev => [...prev, { role: 'user', text }])
    setQuestion('')
    setLoading(true)
    setError('')

    try {
      const response = await fetch('http://127.0.0.1:3001/api/stylist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: 'Contexto recente: ' + history + '\nPergunta atual: ' + text,
          pieces: pieces.map(p => ({
            name: p.name,
            category: p.category,
            color: p.color,
            style: p.style
          }))
        }),
        signal: AbortSignal.timeout(35000)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(response.status === 429
          ? 'Limite gratuito atingido. Tente novamente mais tarde.'
          : data.error || 'Erro ao consultar a IA.')
      }

      setMessages(prev => [...prev, {
        role: 'assistant',
        text: String(data.answer).replace(/\*\*/g, '')
      }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Servidor indisponível.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="ia-section" id="consultora-ia">
      <div className="ia-header">
        <div className="ia-avatar">S</div>
        <div>
          <h2>Sara IA</h2>
          <p>Sua consultora pessoal de moda</p>
        </div>
      </div>

      <div className="ia-chat" aria-live="polite">
        {messages.map((m, i) =>
          <div key={i} className={'ia-message ' + m.role}>
            {m.text}
          </div>
        )}
        {loading && <div className="ia-message assistant">Analisando seu guarda-roupa...</div>}
        {error && <p className="error">{error}</p>}
      </div>

      <div className="ia-suggestions">
        {[
          'Monte um look para trabalhar',
          'Quero um look elegante',
          'O que combina com minhas roupas?'
        ].map(text =>
          <button key={text} onClick={() => setQuestion(text)}>{text}</button>
        )}
      </div>

      <form className="ia-form" onSubmit={e => {
        e.preventDefault()
        void send()
      }}>
        <input
          value={question}
          maxLength={450}
          onChange={e => setQuestion(e.target.value)}
          placeholder="Pergunte à sua consultora..."
        />
        <button className="primary" disabled={loading || !question.trim()}>
          {loading ? 'Aguarde...' : 'Enviar'}
        </button>
      </form>

      <p className="ia-note">
        Suas fotografias permanecem no navegador.
      </p>
    </section>
  )
}