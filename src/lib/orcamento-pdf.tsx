// PDF do orçamento, com a identidade visual da Isa (Playfair Display, Inter e o rosa da marca).
// Segue o formato do orçamento que ela já mandava pelo WhatsApp: serviço, etapas,
// escopo, organizadores em consignado, valor e formas de pagamento.
// O deslocamento e a conta da calculadora NUNCA entram aqui.
import 'server-only'
import path from 'node:path'
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'

const fontes = path.join(process.cwd(), 'src/assets/fontes-pdf')
Font.register({ family: 'Playfair', fonts: [
  { src: path.join(fontes, 'PlayfairDisplay-Bold.ttf'), fontWeight: 700 },
  { src: path.join(fontes, 'PlayfairDisplay-Italic.ttf'), fontStyle: 'italic' },
] })
Font.register({
  family: 'Inter',
  fonts: [
    { src: path.join(fontes, 'Inter-Regular.ttf'), fontWeight: 400 },
    { src: path.join(fontes, 'Inter-SemiBold.ttf'), fontWeight: 600 },
  ],
})
// Sem hifenização automática (em português ela quebra palavras de um jeito estranho)
Font.registerHyphenationCallback((palavra) => [palavra])

const COR = { rosa: '#DB2777', rosaEscuro: '#BE185D', rosaClaro: '#FCE7F3', fundo: '#FFF5F7', tinta: '#1A1A1A', cinza: '#6B7280' }

const s = StyleSheet.create({
  pagina: { fontFamily: 'Inter', fontSize: 10.5, color: COR.tinta, paddingTop: 48, paddingBottom: 72, paddingHorizontal: 52, lineHeight: 1.45 },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `1.5pt solid ${COR.rosaClaro}`, paddingBottom: 16 },
  // A Playfair gerada a partir da fonte variável mede a linha baixa demais: altura fixa evita sobreposição
  marca: { fontFamily: 'Playfair', fontWeight: 700, fontSize: 26, color: COR.rosa, lineHeight: 1.3, height: 34 },
  submarca: { fontSize: 8.5, letterSpacing: 2, color: COR.rosaEscuro, marginTop: 4 },
  numero: { fontSize: 9, color: COR.cinza, textAlign: 'right' },
  numeroForte: { fontWeight: 600, color: COR.tinta, fontSize: 10.5 },
  para: { marginTop: 22, fontSize: 10, color: COR.cinza },
  paraNome: { fontWeight: 600, color: COR.tinta },
  titulo: { fontFamily: 'Playfair', fontWeight: 700, fontSize: 21, marginTop: 6, lineHeight: 1.3 },
  rotulo: { fontSize: 8.5, fontWeight: 600, letterSpacing: 1.5, color: COR.rosaEscuro, marginTop: 22, marginBottom: 6 },
  etapa: { flexDirection: 'row', marginBottom: 3 },
  ponto: { width: 12, color: COR.rosa, fontWeight: 600 },
  escopo: { marginTop: 18, backgroundColor: COR.fundo, borderRadius: 6, padding: 12, fontWeight: 600 },
  nota: { marginTop: 12, fontFamily: 'Playfair', fontStyle: 'italic', fontSize: 10, color: COR.cinza },
  valorCaixa: { marginTop: 22, border: `1.5pt solid ${COR.rosa}`, borderRadius: 8, padding: 14 },
  valorRotulo: { fontSize: 8.5, fontWeight: 600, letterSpacing: 1.5, color: COR.rosaEscuro },
  valor: { fontFamily: 'Playfair', fontWeight: 700, fontSize: 24, marginTop: 4, lineHeight: 1.3, height: 32, marginBottom: 4 },
  condicao: { marginTop: 4, fontSize: 10 },
  obs: { marginTop: 16, fontSize: 10, color: COR.tinta },
  assinatura: { marginTop: 26, fontFamily: 'Playfair', fontStyle: 'italic', fontSize: 12 },
  rodape: { position: 'absolute', bottom: 32, left: 52, right: 52, borderTop: `1pt solid ${COR.rosaClaro}`, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8.5, color: COR.cinza },
})

export type DadosPdf = {
  numero: string
  data: string
  cliente: string
  bairro: string | null
  titulo: string
  etapas: string[]
  escopo: string
  textoConsignado: string | null
  observacoes: string | null
  valorCentavos: number
  sinalPct: number
  formasPagamento: string
  assinatura: string
  whatsapp: string
  instagram: string
}

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function Orcamento({ d }: { d: DadosPdf }) {
  const sinal = Math.round((d.valorCentavos * d.sinalPct) / 100)
  return (
    <Document title={`Orçamento ${d.numero} · ${d.cliente}`} author="Isa Paglioni" language="pt-BR">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo}>
          <View>
            <Text style={s.marca}>Isa Paglioni</Text>
            <Text style={s.submarca}>PERSONAL ORGANIZER</Text>
          </View>
          <View>
            <Text style={s.numero}>
              Orçamento <Text style={s.numeroForte}>nº {d.numero}</Text>
            </Text>
            <Text style={s.numero}>{d.data}</Text>
          </View>
        </View>

        <Text style={s.para}>
          Para <Text style={s.paraNome}>{d.cliente}</Text>
          {d.bairro ? `, ${d.bairro}` : ''}
        </Text>
        <Text style={s.titulo}>{d.titulo}</Text>

        {d.etapas.length > 0 && (
          <>
            <Text style={s.rotulo}>ETAPAS DO TRABALHO</Text>
            {d.etapas.map((e, i) => (
              <View key={i} style={s.etapa} wrap={false}>
                <Text style={s.ponto}>•</Text>
                <Text style={{ flex: 1 }}>{e}</Text>
              </View>
            ))}
          </>
        )}

        {d.escopo && <Text style={s.escopo}>{d.escopo}</Text>}
        {d.textoConsignado && <Text style={s.nota}>{d.textoConsignado}</Text>}
        {d.observacoes && <Text style={s.obs}>{d.observacoes}</Text>}

        <View style={s.valorCaixa} wrap={false}>
          <Text style={s.valorRotulo}>VALOR</Text>
          <Text style={s.valor}>{reais(d.valorCentavos)}</Text>
          {d.sinalPct > 0 && d.sinalPct < 100 && (
            <Text style={s.condicao}>
              {d.sinalPct}% ({reais(sinal)}) para reservar a data e o restante ({reais(d.valorCentavos - sinal)}) no dia do serviço.
            </Text>
          )}
          <Text style={s.condicao}>Formas de pagamento: {d.formasPagamento}</Text>
        </View>

        <Text style={s.assinatura}>{d.assinatura}</Text>

        <View style={s.rodape} fixed>
          <Text>WhatsApp {d.whatsapp}</Text>
          <Text>Instagram {d.instagram}</Text>
        </View>
      </Page>
    </Document>
  )
}

export const gerarPdf = (d: DadosPdf) => renderToBuffer(<Orcamento d={d} />)
