import { defineConfig } from 'vite';
import {sceneImageBuild} from './tools/sceneImageBuild.js';
import {offlineBuild} from './tools/offlineBuild.js';
export default defineConfig({ plugins:[sceneImageBuild(),offlineBuild()], base: './', build: { target: 'es2022' }, server: {port:5173,watch:{ignored:['**/.local-validation/**']}}, preview:{port:4173} });
