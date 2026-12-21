import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import htmlPurge from 'vite-plugin-purgecss';
import { fileURLToPath, URL } from 'node:url';

/* Classes built dynamically (template literals / computed maps) that
   PurgeCSS cannot statically detect — safelisted so they survive. */
const DYNAMIC_CLASS_SAFELIST = [
  /* status / pill vocabulary (lib/format) */
  /^st-(approved|pending|rejected|info|muted|orange)$/,
  /pill/, /pill-status/,
  /* segmented buttons & calendar flags */
  /seg-btn/, /cal-flag/, /static-pill/, /f-(pending|approved)/,
  /* avatars */
  /avatar(-[a-z]+)?$/,
  /* tabs / modals / notifications */
  /^tab/, /^modal(-lg)?$/, /^notif/, /sdot/,
  /* form fields & toasts */
  /^field/, /invalid/, /^toast(-(error|success))?$/,
  /* buttons */
  /^btn(-sm|-primary)?$/,
  /* analytics bars */
  /ana-(bar-row|clk|track|fill|vl|nm)/,
  /* charts */
  /chart-wrap/, /tooltip/, /tt-(title|row)/, /donut-wrap|donut-box|donut-center/, /dept-(legend|row)/, /dot/, /name/, /nums/, /funnel-row|stage|track|bar|count/,
  /* layout / shell */
  /sidebar/, /topbar/, /logo(-img|-text|-name|-sub)?$/, /logout-/, /empty/, /card/, /sr-only/,
  /auth-(container|card|brand|mark|title|sub|field|inwrap|toggle|row|remember|hint|error|btn|demo)/,
  /nm$|^sl$/, /boot-splash/, /pulse/,
  /* generic Files register (upload queue, drop zone, toolbar) */
  /^files-/, /^file-/, /^drop-zone/,
  /* generic states */
  /active$/, /on$/, /read$/, /off$/, /done$/, /row-flash$/, /search-hit$/, /event$/, /as-button$/,
];

const serverEnvDirectory = fileURLToPath(new URL('../server', import.meta.url));

export default defineConfig(({ mode }) => {
  const apiPrefix = loadEnv(mode, serverEnvDirectory, 'API_PREFIX').API_PREFIX || '/api';
  const apiPort = Number(loadEnv(mode, serverEnvDirectory, 'PORT').PORT || '5000');
  const devPort = Number(loadEnv(mode, serverEnvDirectory, 'VITE_DEV_PORT').VITE_DEV_PORT || '5173');

  if (!/^\/[A-Za-z0-9/_-]+$/.test(apiPrefix) || apiPrefix.endsWith('/')) {
    throw new Error('API_PREFIX must start with "/" and must not end with "/".');
  }
  if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  if (!Number.isInteger(devPort) || devPort < 1 || devPort > 65535) {
    throw new Error('VITE_DEV_PORT must be an integer between 1 and 65535.');
  }

  return {
    define: {
      'import.meta.env.VITE_API_PREFIX': JSON.stringify(apiPrefix),
    },
    plugins: [
      react(),
      /* Remove CSS that no page uses (esp. the login page, which uses a
         small fraction of app.css). Runs in production builds only. */
      htmlPurge({
        safelist: DYNAMIC_CLASS_SAFELIST,
        /* PurgeCSS scans HTML + JS output for class names. */
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    /* base: '/' ensures all asset paths are root-relative so the SPA
       works when served from the same origin as the API in production. */
    base: '/',
    server: {
      port: devPort,
      proxy: {
        [apiPrefix]: `http://127.0.0.1:${apiPort}`,
      },
    },
    build: {
      outDir: 'dist',
      /* Source maps are disabled for production builds so build output contains
         only minified assets (no .map files, no source references). */
      sourcemap: false,
      /* esbuild minification is on by default in production; make it explicit. */
      cssMinify: 'esbuild',
      /* Split CSS per chunk so lazy route chunks only pull their own styles. */
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          /* Vendor (react / react-router-dom) split from app code so the
             login entry stays small and route chunks don't duplicate it. */
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
          },
        },
      },
    },
  };
});
