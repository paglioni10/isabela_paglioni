import { exigirUsuario } from '../../../../lib/sessao'

export default async function Conta() {
  const usuario = await exigirUsuario()
  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Conta</h1>
      <div className="mt-5 rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
        <p className="text-lg font-semibold text-gray-900">{usuario.nome}</p>
        <p className="text-base text-gray-500">{usuario.email}</p>
      </div>

      <form action="/api/auth/sair" method="post" className="mt-8">
        <button className="min-h-14 w-full rounded-2xl bg-white px-6 text-lg font-semibold text-pink-800 ring-1 ring-pink-200 active:bg-pink-50">
          Sair deste aparelho
        </button>
      </form>
    </section>
  )
}
