# RAK$ CLUB MAGAZINE

[![CI — Build](https://github.com/eneekoruiz/revista/actions/workflows/ci.yml/badge.svg)](https://github.com/eneekoruiz/revista/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Demo-revista--omega.vercel.app-0070f3?style=flat&logo=vercel&logoColor=white)](https://revista-omega.vercel.app)

> 🌐 **Despliegue en vivo:** [https://revista-omega.vercel.app](https://revista-omega.vercel.app)

Plataforma digital interactiva y revista oficial desarrollada para la promotora y marca de eventos **RAK$ CLUB**. Combina una experiencia visual con elementos 3D interactivos en tiempo real con un gestor de contenidos Headless (Sanity.io) que permite edición visual directa sin modificar código.

## Características técnicas

- **Experiencia 3D interactiva:** Modelos y animaciones renderizados en el navegador mediante React Three Fiber y Three.js.
- **CMS Headless y edición visual:** Integración con Sanity.io (@sanity/visual-editing) para actualización de reportajes, portadas y contenidos con previsualización en tiempo real.
- **Arquitectura frontend:** Construido sobre Next.js (App Router), TypeScript y Tailwind CSS.
- **Optimización de rendimiento:** Carga bajo demanda de geometrías 3D y optimización de activos estáticos.

## Stack técnico

- **Framework:** Next.js (App Router), React, TypeScript.
- **Gráficos 3D:** React Three Fiber, @react-three/drei, Three.js.
- **Gestor de contenidos (CMS):** Sanity Studio, @sanity/client, @sanity/visual-editing.
- **Estilos:** Tailwind CSS, Framer Motion.

## Desarrollo local

1. Instalar dependencias:
   `ash
   npm install
   `

2. Configurar variables de entorno en .env.local:
   `ash
   NEXT_PUBLIC_SANITY_PROJECT_ID=tu_project_id
   NEXT_PUBLIC_SANITY_DATASET=production
   `

3. Iniciar el entorno de desarrollo:
   `ash
   npm run dev
   `

El panel de gestión de contenidos de Sanity está integrado y se encuentra disponible en la ruta /studio.