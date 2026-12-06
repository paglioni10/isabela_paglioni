// Service worker do app "Painel da Isa".
// - Notificações (Web Push), nos dois painéis enquanto convivem: o antigo (/admin) e o novo (/painel).
// - Só no painel novo: abre sem internet, mostrando a última versão das telas.
//   O painel antigo (/admin) não tem nenhuma requisição interceptada.

const NO_PAINEL_NOVO = self.registration.scope.includes('/painel')
const VERSAO = 'v2' // v2: ícones da marca nova
const CACHE_ARQUIVOS = `painel-arquivos-${VERSAO}` // JS, CSS, fontes e ícones (mudam de nome a cada deploy)
const CACHE_TELAS = 'painel-telas' // última versão de cada tela visitada
const SEM_INTERNET = '/painel/sem-internet'
// Telas com dados pessoais das clientes ou dinheiro: nunca ficam guardadas no celular
const NAO_GUARDAR = ['/painel/clientes', '/painel/financeiro', '/painel/conta', '/painel/entrar']

self.addEventListener('install', (event) => {
  self.skipWaiting()
  if (NO_PAINEL_NOVO) event.waitUntil(caches.open(CACHE_TELAS).then((c) => c.add(SEM_INTERNET)).catch(() => {}))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Apaga arquivos de versões antigas do service worker
      const nomes = await caches.keys()
      await Promise.all(nomes.filter((n) => n.startsWith('painel-arquivos-') && n !== CACHE_ARQUIVOS).map((n) => caches.delete(n)))
      await self.clients.claim()
    })()
  )
})

// ── Sem internet ────────────────────────────────────────────────────

// No desenvolvimento os arquivos não mudam de nome a cada alteração: guardá-los
// mostraria código antigo. Na Vercel cada deploy gera nomes novos.
const DESENVOLVIMENTO = self.location.hostname === 'localhost'

const ehArquivo = (url) =>
  !DESENVOLVIMENTO &&
  (url.pathname.startsWith('/_next/static/') || /^\/painel\/[\w-]+\.(png|webmanifest)$/.test(url.pathname) || url.pathname === '/favicon.ico')

async function arquivo(request) {
  const cache = await caches.open(CACHE_ARQUIVOS)
  const guardado = await cache.match(request)
  if (guardado) return guardado
  const resposta = await fetch(request)
  if (resposta.ok) cache.put(request, resposta.clone())
  return resposta
}

// No computador de desenvolvimento as telas demoram a ser montadas: lá não há limite de tempo
const LIMITE_MS = DESENVOLVIMENTO ? 120000 : 6000

async function tela(request, url) {
  const cache = await caches.open(CACHE_TELAS)
  try {
    // Internet primeiro; se demorar demais (sinal fraco), usa a versão guardada
    const resposta = await Promise.race([
      fetch(request),
      new Promise((_, falha) => setTimeout(() => falha(new Error('lento')), LIMITE_MS)),
    ])
    const guardar = resposta.ok && !resposta.redirected && !NAO_GUARDAR.some((p) => url.pathname.startsWith(p))
    if (guardar) cache.put(url.pathname, resposta.clone())
    return resposta
  } catch {
    return (await cache.match(url.pathname)) || (await cache.match(SEM_INTERNET)) || Response.error()
  }
}

// ── Compartilhar da galeria ─────────────────────────────────────────
// Na galeria do Android: selecionar fotos → Compartilhar → Painel da Isa.
// Os arquivos ficam guardados no celular e a tela de fotos coloca na fila de envio.

function abrirBanco() {
  return new Promise((ok, falha) => {
    const pedido = indexedDB.open('painel-isa', 2)
    // Mesmas lojas criadas pelo app (fotos/fila.ts)
    pedido.onupgradeneeded = () => {
      const db = pedido.result
      if (!db.objectStoreNames.contains('fila')) db.createObjectStore('fila', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('compartilhados')) db.createObjectStore('compartilhados', { autoIncrement: true })
      if (!db.objectStoreNames.contains('pendencias')) db.createObjectStore('pendencias', { keyPath: 'id' })
    }
    pedido.onsuccess = () => ok(pedido.result)
    pedido.onerror = () => falha(pedido.error)
  })
}

async function receberCompartilhados(request) {
  try {
    const dados = await request.formData()
    const arquivos = dados.getAll('arquivos').filter((a) => a instanceof File && a.size > 0)
    const db = await abrirBanco()
    await new Promise((ok, falha) => {
      const t = db.transaction('compartilhados', 'readwrite')
      for (const arquivo of arquivos) t.objectStore('compartilhados').add(arquivo)
      t.oncomplete = ok
      t.onerror = () => falha(t.error)
    })
    db.close()
    return Response.redirect(`/painel/fotos?compartilhados=${arquivos.length}`, 303)
  } catch {
    return Response.redirect('/painel/fotos?compartilhados=erro', 303)
  }
}

self.addEventListener('fetch', (event) => {
  if (!NO_PAINEL_NOVO) return
  if (event.request.method === 'POST' && new URL(event.request.url).pathname === '/painel/compartilhar') {
    return event.respondWith(receberCompartilhados(event.request))
  }
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return // fotos do R2 e afins: direto
  if (ehArquivo(url)) return event.respondWith(arquivo(event.request))
  if (event.request.mode === 'navigate' && url.pathname.startsWith('/painel')) return event.respondWith(tela(event.request, url))
  // Dados (/api) e trocas de tela internas do app: sempre direto da internet
})

// Mensagens do app:
// - 'apagar-telas': ao sair da conta
// - { tipo: 'aquecer', urls }: guarda já as telas principais (Hoje, Agenda, Marcar...),
//   para abrirem sem internet mesmo que a Isa ainda não tenha passado por elas
self.addEventListener('message', (event) => {
  if (event.data === 'apagar-telas') event.waitUntil(caches.delete(CACHE_TELAS))
  if (NO_PAINEL_NOVO && event.data?.tipo === 'aquecer' && Array.isArray(event.data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_TELAS)
        for (const caminho of event.data.urls) {
          if (typeof caminho !== 'string' || !caminho.startsWith('/painel') || NAO_GUARDAR.some((p) => caminho.startsWith(p))) continue
          try {
            const resposta = await fetch(caminho, { credentials: 'same-origin' })
            if (resposta.ok && !resposta.redirected) await cache.put(caminho, resposta)
          } catch {}
        }
      })()
    )
  }
})

// ── Notificações ────────────────────────────────────────────────────

// Para onde a notificação leva por padrão, conforme o painel que registrou este aparelho
const PADRAO = NO_PAINEL_NOVO ? '/painel/instagram' : '/admin/aprovar'

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Painel da Isa', {
      body: data.body || '',
      icon: '/painel/icon-192.png',
      badge: '/painel/badge-96.png',
      tag: data.tag,
      data: { url: data.url || PADRAO },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || PADRAO, self.location.origin).href
  // Link externo (o post publicado no Instagram): só abre
  if (!url.startsWith(self.location.origin)) {
    event.waitUntil(self.clients.openWindow(url))
    return
  }
  const escopo = self.registration.scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      // Se o app já estiver aberto, traz para frente na tela certa
      for (const client of list) {
        if (client.url.startsWith(escopo) && 'focus' in client) {
          client.navigate(url).catch(() => {})
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
