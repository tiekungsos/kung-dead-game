import { defineConfig } from 'vite';
// @ts-ignore plain JavaScript module
import { attach } from './server/rooms.mjs';
// The rooms live inside the dev server too, so two tabs on localhost can already play together.
const rooms = { name: 'rooms', configureServer(s: { httpServer: unknown }) { if (s.httpServer) attach(s.httpServer); }, configurePreviewServer(s: { httpServer: unknown }) { attach(s.httpServer); } };
export default defineConfig({ base: './', plugins: [rooms], server: { host: true, headers: { 'Document-Policy': 'js-profiling' } }, build: { chunkSizeWarningLimit: 1500 } });
