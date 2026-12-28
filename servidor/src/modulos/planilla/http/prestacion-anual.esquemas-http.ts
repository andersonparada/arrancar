import { z } from 'zod';
import { fechaObligatoria, fechaOpcional } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaParamsDelResumen = z.object({ periodo: fechaObligatoria() });

export const esquemaPreparacion = z.object({ periodo: fechaObligatoria(), fechaDePago: fechaOpcional() });
