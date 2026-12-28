import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaParamsDelResumen = z.object({ periodo: fechaObligatoria() });
