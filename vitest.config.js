import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Config separada: os testes não precisam do Module Federation.
export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', include: ['tests/**/*.test.{js,jsx}'] },
});
