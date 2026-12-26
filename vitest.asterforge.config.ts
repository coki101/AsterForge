import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()],test:{environment:'jsdom',include:['src/test/*.test.tsx'],setupFiles:['./src/test/setup.ts'],globals:true,clearMocks:true}});
