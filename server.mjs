import http from 'node:http'
import { atenderProvador } from './provador.mjs'

const apiKey = process.env.GROQ_API_KEY
const allowed = [
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin

  if (origin && !allowed.includes(origin)) {
    res.writeHead(403)
    return res.end('Acesso negado')
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin)
  }

  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.url === '/api/provador') {
  return await atenderProvador(req, res)
    }
    
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  if (req.url === '/health' && req.method === 'GET') {
    return res.end(JSON.stringify({
      servidor: 'Sara IA',
      chaveConfigurada: Boolean(apiKey)
    }))
  }

  if (req.url !== '/api/stylist' || req.method !== 'POST') {
    res.writeHead(404)
    return res.end(JSON.stringify({ error: 'Rota inexistente' }))
  }

  if (!apiKey) {
    res.writeHead(503)
    return res.end(JSON.stringify({ error: 'Chave não configurada' }))
  }

  try {
    let body = ''

    for await (const chunk of req) {
      body += chunk
      if (body.length > 30000) {
        res.writeHead(413)
        return res.end(JSON.stringify({ error: 'Dados muito grandes' }))
      }
    }

    const data = JSON.parse(body)

    const question = String(data.question || '').slice(0, 1000)

    const pieces = (Array.isArray(data.pieces) ? data.pieces : [])
      .slice(0, 100)
      .map(p => ({
        name: String(p.name || '').slice(0, 70),
        category: String(p.category || '').slice(0, 40),
        color: String(p.color || '').slice(0, 40),
        style: String(p.style || '').slice(0, 40)
      }))

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          max_completion_tokens: 1024,
          messages: [
            {
              role: 'system',
              content: 'Você é Sara IA, uma consultora de moda. Responda em português brasileiro. Sugira looks usando as peças cadastradas. Seja elegante, criativa, objetiva e não invente roupas que a usuária não possui.'
            },
            {
              role: 'user',
              content: JSON.stringify({ question, pieces })
            }
          ]
        }),
        signal: AbortSignal.timeout(30000)
      }
    )

    if (!response.ok) {
      res.writeHead(response.status)
      return res.end(JSON.stringify({
        error: `Erro na API Groq (${response.status})`
      }))
    }

    const result = await response.json()

    res.end(JSON.stringify({
      answer: result.choices?.[0]?.message?.content || 'Nenhuma resposta recebida.'
    }))
  } catch {
    res.writeHead(500)
    res.end(JSON.stringify({
      error: 'Não foi possível consultar a Sara IA.'
    }))
  }
})

server.listen(3001, '127.0.0.1', () => {
  console.log('Servidor Sara IA iniciado na porta 3001!')
})