import { Client, handle_file } from '@gradio/client'

let ocupado = false

function responder(res, status, dados) {
  res.writeHead(status, {
    'Content-Type': 'application/json'
  })
  return res.end(JSON.stringify(dados))
}

function converterFoto(foto) {
  if (typeof foto !== 'string') {
    throw new Error('Foto inválida')
  }

  const match = foto.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  )

  if (!match) throw new Error('Formato inválido')

  return new Blob(
    [Buffer.from(match[2], 'base64')],
    { type: match[1] }
  )
}
export async function atenderProvador(req, res) {
  const origem = req.headers.origin

  const permitidas = [
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ]

  if (origem && !permitidas.includes(origem)) {
    res.removeHeader('Access-Control-Allow-Origin')
    return responder(res, 403, { error: 'Origem não permitida' })
  }

  if (origem) {
    res.setHeader('Access-Control-Allow-Origin', origem)
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Vary', 'Origin')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  if (req.method === 'GET') {
    return responder(res, 200, { provador: 'Conectado' })
  }

  if (req.method !== 'POST') {
    return responder(res, 405, { error: 'Método inválido' })
  }

  if (ocupado) {
    return responder(res, 429, { error: 'Aguarde a geração atual' })
  }

  ocupado = true
    try {
    let body = ''

    for await (const chunk of req) {
      body += chunk

      if (body.length > 12000000) {
        return responder(res, 413, { error: 'Imagens muito grandes' })
      }
    }

    const dados = JSON.parse(body)

    if (!['tops', 'bottoms', 'one-pieces'].includes(dados.category)) {
      return responder(res, 400, { error: 'Categoria inválida' })
    }

    const app = await Client.connect('fashn-ai/fashn-vton-1.5', {
  token: process.env.HF_TOKEN
    })

    const resultado = await app.predict('/try_on', {
      person_image: handle_file(converterFoto(dados.person)),
      garment_image: handle_file(converterFoto(dados.garment)),
      category: dados.category,
      garment_photo_type: dados.photoType === 'model'
        ? 'model' : 'flat-lay',
      num_timesteps: 25,
      guidance_scale: 1.5,
      seed: 42,
      segmentation_free: true
    })
        const arquivo = new URL(resultado.data[0].url)

    if (arquivo.origin !== 'https://fashn-ai-fashn-vton-1-5.hf.space') {
      throw new Error('Origem da imagem inválida')
    }

    const resposta = await fetch(arquivo, { redirect: 'error' })

    if (!resposta.ok) {
      throw new Error('Falha ao carregar a imagem')
    }

    const tipo = resposta.headers.get('content-type')?.split(';')[0]

    if (!['image/webp', 'image/png', 'image/jpeg'].includes(tipo)) {
      throw new Error('Imagem inválida')
    }

    const buffer = Buffer.from(await resposta.arrayBuffer())

    return responder(res, 200, {
      image: `data:${tipo};base64,${buffer.toString('base64')}`
    })

  } catch (erro) {
    console.error('Erro do provador:', erro?.message ?? erro?.detail ?? erro)
    return responder(res, 500, {
      error: 'Não foi possível gerar a imagem. Tente novamente mais tarde.'
    })
  } finally {
    ocupado = false
  }
}