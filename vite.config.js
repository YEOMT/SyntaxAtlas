import { defineConfig } from 'vite';
import {offlineBuild} from './tools/offlineBuild.js';
export default defineConfig({ plugins:[offlineBuild()], base: './', build: { target: 'es2022' }, server: {port:5173,watch:{ignored:['**/.local-validation/**']}}, preview:{port:4173} });
