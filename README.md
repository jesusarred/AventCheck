# Control de Asistencia — Avent

Sistema de check-in de empleados con escaneo de código de barras, modo kiosco, reportes y más.

## Desplegar en Vercel

### Opción 1: Desde GitHub (recomendado)

1. Sube esta carpeta a un repositorio de GitHub
2. Ve a [vercel.com](https://vercel.com) e inicia sesión
3. Click **"Add New Project"**
4. Importa tu repositorio
5. Vercel detectará Vite automáticamente — solo da click en **Deploy**

### Opción 2: Vercel CLI

```bash
# Instalar Vercel CLI
npm i -g vercel

# Dentro de la carpeta del proyecto
cd checkin-app
npm install
vercel
```

Sigue las instrucciones en terminal. Vercel detectará Vite y configurará todo.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre `http://localhost:5173` en tu navegador.

## Estructura

```
checkin-app/
├── index.html          # HTML entry
├── package.json        # Dependencias
├── vite.config.js      # Config de Vite
├── vercel.json         # Routing SPA
├── .gitignore
└── src/
    ├── main.jsx        # React entry point
    └── App.jsx         # Componente principal (toda la app)
```
