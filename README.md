# RAK$ CLUB · Plataforma Digital y Revista

Plataforma digital interactiva y revista editorial para la marca de eventos y club nocturno RAK$ CLUB, combinando modelado y animaciones 3D en tiempo real con gestión de contenidos desacoplada (Headless CMS).

- **Demo en vivo:** [revista-omega.vercel.app](https://revista-omega.vercel.app)
- **Documentación de arquitectura:** [DeepWiki - revista](https://deepwiki.com/eneekoruiz/revista)

## Propósito y Valor del Producto

Desarrollada para proyectar la identidad de marca de RAK$, la plataforma sirve como punto de encuentro entre la venta y anuncio de eventos musicales, entrevistas exclusivas a artistas y cultura de club. Ofrece una experiencia visual diferencial mediante gráficos 3D interactivos optimizados para navegador web.

- **Experiencia Inmersiva 3D:** Escena interactiva construida con Three.js y React Three Fiber con efectos de postprocesado (bloom, aberración cromática, grain) y renderizado adaptativo según la GPU del cliente.
- **Gestión Editorial Headless:** Integración con Sanity CMS para publicación y actualización en tiempo real de artículos, galerías fotográficas de eventos y programación de DJs sin necesidad de redesplegar.
- **Animaciones y Tipografía Dinámica:** Coreografías de scroll y transiciones cinéticas mediante GSAP ScrollTrigger con fuentes display fluidas (Anton, Bebas Neue, Inter).

## Stack Técnico

- **Framework Web:** Next.js (App Router), React 19, TypeScript
- **Gráficos 3D & Efectos:** Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`
- **Animación & Estilos:** GSAP, Tailwind CSS, Styled Components
- **Gestión de Contenido (CMS):** Sanity v3 (`sanity`, `next-sanity`), `@sanity/image-url`
- **Calidad de Código:** ESLint, Prettier

## Puesta en Marcha Local

### Prerrequisitos

- Node.js 18+
- Proyecto Sanity (público o de desarrollo)

### Instalación

```bash
git clone https://github.com/eneekoruiz/revista.git
cd revista
npm install
```

### Variables de Entorno

Crear `.env.local`:

```dotenv
NEXT_PUBLIC_SANITY_PROJECT_ID=your-project-id
NEXT_PUBLIC_SANITY_DATASET=production
SANITY_API_READ_TOKEN=your-optional-read-token
```

### Ejecución

```bash
# Iniciar servidor de desarrollo
npm run dev

# Compilar para producción
npm run build
```
