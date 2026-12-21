// Contenido de respaldo cuando Sanity no responde. Vive fuera de los componentes
// de cliente para que las páginas del servidor también puedan usarlo.

export interface Item {
  _id: string
  slug?: string
  type: 'article' | 'contribution'
  title: string
  excerpt: string
  publishedAt: string
  tags?: string[]
  contributorName?: string
  contributorLink?: string
  featureImage?: string
  readingTime?: number
}

export const DEFAULT_ITEMS: Item[] = [
  {
    _id: 'origen-raks',
    slug: 'el-origen-de-raks-club',
    type: 'article',
    title: 'EL ORIGEN DE RAK$ CLUB: CÓMO TITO Y TELMO CREARON LA NOCHE VASCA',
    excerpt: 'Alejandro (Tito) y Telmo fundaron RAK$ CLUB con una misión clara: traer la mejor música urbana al norte de España. Lo que empezó como una fiesta en Donostia se convirtió en el sello de la escena.',
    publishedAt: new Date().toISOString(),
    tags: ['HISTORIA', 'RAK$ CLUB', 'DONOSTIA'],
    featureImage: 'https://images.unsplash.com/photo-1571266028243-d220c6a0497d?auto=format&fit=crop&q=80&w=1000',
    readingTime: 5,
  },
  {
    _id: 'dabadaba-heart',
    slug: 'dabadaba-corazon-escena-donostia',
    type: 'article',
    title: 'DABADABA: LA SALA QUE SE CONVIRTIÓ EN EL CORAZÓN DE LA ESCENA URBANA DE DONOSTIA',
    excerpt: 'La sala Dabadaba de San Sebastián ha acogido algunos de los mejores "vuelos" de RAK$ CLUB. Un espacio alternativo que de día es lounge y de noche se transforma en el epicentro del trap vasco.',
    publishedAt: new Date(Date.now() - 86400000).toISOString(),
    tags: ['DABADABA', 'DONOSTIA', 'SALA'],
    featureImage: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&q=80&w=1000',
    readingTime: 4,
  },
  {
    _id: 'vuelo-50-bilbao',
    slug: 'vuelo-50-santana27-bilbao',
    type: 'article',
    title: 'VUELO N°50: LA FIESTA QUE ROMPIÓ TODOS LOS RECORDS EN SANTANA 27 BILBAO',
    excerpt: 'El vuelo número 50 de RAK$ CLUB en la sala Santana 27 de Bilbao fue histórico. Sold out en 48 horas, artistas invitados y una noche que nadie olvidará. Crónica completa.',
    publishedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    tags: ['BILBAO', 'VUELOS', 'CRÓNICA'],
    featureImage: 'https://images.unsplash.com/photo-1574169208507-84376144848b?auto=format&fit=crop&q=80&w=1000',
    readingTime: 6,
  },
  {
    _id: 'guia-lista',
    slug: 'como-conseguir-lista-raks-club',
    type: 'contribution',
    title: 'CÓMO CONSEGUIR LISTA EN RAK$ CLUB: GUÍA COMPLETA PARA LA ESCENA',
    excerpt: 'Todo lo que necesitas saber para entrar gratis o con descuento en los próximos vuelos. Desde las listas VIP hasta los canales de Telegram de la comunidad RAK$.',
    publishedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    contributorName: 'La Comunidad RAK$',
    tags: ['GUÍA', 'LISTA', 'CONSEJOS'],
    featureImage: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&q=80&w=1000',
    readingTime: 3,
  },
  {
    _id: 'artistas-trap-vasco',
    slug: 'trap-vasco-artistas-raks-club',
    type: 'article',
    title: 'TRAP VASCO EN ASCENSO: LOS ARTISTAS QUE SUENAN EN CADA VUELO DE RAK$ CLUB',
    excerpt: 'De Donostia a Irun, pasando por Bilbao. Estos son los nombres del trap, reggaeton y dancehall vasco que RAK$ CLUB ha puesto en el mapa de la música urbana del norte.',
    publishedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    tags: ['MÚSICA', 'TRAP', 'ARTISTAS'],
    featureImage: 'https://images.unsplash.com/photo-1493676304819-0d7a8d026dcf?auto=format&fit=crop&q=80&w=1000',
    readingTime: 7,
  },
  {
    _id: 'expansion-norte',
    slug: 'expansion-raks-club-norte-espana',
    type: 'article',
    title: 'DESDE IRÚN HASTA EL MUNDO: LA EXPANSIÓN DE RAK$ CLUB POR EL NORTE',
    excerpt: 'Lo que empezó en Donostia ya llega a Irún (Sala CBA), Bilbao (Santana 27) y más ciudades. RAK$ CLUB está redibujando el mapa de la fiesta urbana en el norte de España.',
    publishedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    tags: ['EXPANSIÓN', 'IRUN', 'BILBAO'],
    featureImage: 'https://images.unsplash.com/photo-1598387993281-cecf8b71a8f8?auto=format&fit=crop&q=80&w=1000',
    readingTime: 4,
  },
]
