import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'physics', test: /rapier3d/ },
            { name: 'render', test: /node_modules[\\/]three[\\/]/ },
          ],
        },
      },
    },
  },
})
