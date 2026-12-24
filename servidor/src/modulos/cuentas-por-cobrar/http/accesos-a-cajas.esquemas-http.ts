import { z } from 'zod';
import { esquemaParamsDeUsuario } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaParamsUsuarioDeAccesos = esquemaParamsDeUsuario;

/** El conjunto final de cajas del usuario. */
export const esquemaAccesosDeUsuario = z.object({ cajaIds: z.array(z.uuid()).max(5000) });

export type ParamsUsuarioDeAccesos = z.infer<typeof esquemaParamsUsuarioDeAccesos>;
export type AccesosDeUsuarioSolicitado = z.infer<typeof esquemaAccesosDeUsuario>;
