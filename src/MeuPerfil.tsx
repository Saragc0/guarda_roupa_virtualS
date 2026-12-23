import { useState } from 'react'
import './perfil.css'
import ProvadorVirtual, { type PecaProvador } from './ProvadorVirtual'

type Perfil = {
  nome: string
  foto: string
}

const CHAVE = 'sara-perfil-v1'

function carregarPerfil(): Perfil {
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo) return JSON.parse(salvo)
  } catch {
    // Perfil ainda não disponível
  }

  return { nome: 'Sara', foto: '' }
}

export default function MeuPerfil({ pieces }: { pieces: PecaProvador[] }) {
  const [perfil, setPerfil] = useState(carregarPerfil)
  const [mensagem, setMensagem] = useState('')
    async function adicionarFoto(arquivo?: File) {
    if (!arquivo) return

    try {
      const imagem = await createImageBitmap(arquivo)
      const escala = Math.min(1, 1200 / Math.max(
        imagem.width, imagem.height
      ))

      const canvas = document.createElement('canvas')
      canvas.width = Math.round(imagem.width * escala)
      canvas.height = Math.round(imagem.height * escala)

      canvas.getContext('2d')!.drawImage(
        imagem, 0, 0, canvas.width, canvas.height
      )

      imagem.close()

      setPerfil(p => ({
        ...p,
        foto: canvas.toDataURL('image/jpeg', 0.85)
      }))
      setMensagem('Foto selecionada. Salve seu perfil.')
    } catch {
      setMensagem('Não foi possível abrir essa foto.')
    }
  }

  function salvarPerfil() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(perfil))
      setMensagem('Perfil salvo com sucesso!')
    } catch {
      setMensagem('Não foi possível salvar. Verifique o armazenamento.')
    }
  }
    return (
    <section className="meu-perfil">
      <h2>Meu perfil</h2>
      <p>Personalize sua experiência no provador virtual.</p>

      <div className="perfil-conteudo">
        <div className="perfil-foto">
          {perfil.foto ? (
            <img src={perfil.foto} alt="Minha foto de perfil" />
          ) : (
            <span>Adicione sua foto de corpo inteiro</span>
          )}
        </div>

        <div className="perfil-dados">
          <label>Seu nome</label>
          <input
            value={perfil.nome}
            onChange={e => setPerfil(p => ({
              ...p, nome: e.target.value
            }))}
          />

          <label className="perfil-upload">
            Escolher foto
            <input type="file" accept="image/*"
              onChange={e => adicionarFoto(e.target.files?.[0])}
            />
          </label>

          <button onClick={() => {
            setPerfil(p => ({ ...p, foto: '' }))
            setMensagem('Foto removida. Salve para confirmar.')
          }}>Remover foto</button>

          <button onClick={salvarPerfil}>
            Salvar meu perfil
          </button>
          <p role="status">{mensagem}</p>
        </div>
      </div>
      <ProvadorVirtual key={perfil.foto} foto={perfil.foto} pieces={pieces} />
    </section>
  )
}