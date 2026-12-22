import { z } from 'zod';
import { fechaOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaInicioDeProduccion = z.object({ fecha: fechaOpcional() });
export const esquemaAnulacionDeInicio = z.object({ motivo: textoObligatorio(300) });
export const esquemaRetiro = z.object({ causa: textoObligatorio(300), fecha: fechaOpcional() });

export type InicioDeProduccionSolicitado = z.infer<typeof esquemaInicioDeProduccion>;
export type AnulacionDeInicioSolicitada = z.infer<typeof esquemaAnulacionDeInicio>;
export type RetiroSolicitado = z.infer<typeof esquemaRetiro>;
