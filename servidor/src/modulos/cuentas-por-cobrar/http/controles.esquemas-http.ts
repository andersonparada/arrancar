import { z } from 'zod';
import { decimalObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { configuracionDeCuentasPorCobrar } from '../configuracion.js';
import { CLAVES_DE_CONTROLES } from '../dominio/controles-de-ventas.js';

/** El esquema de la variable de configuración de cada control: el mismo que la valida al guardarla. */
const esquemaDe = (clave: string) =>
  configuracionDeCuentasPorCobrar.find((variable) => variable.clave === clave)!.esquema;

/** Los nueve controles y el motivo; los montos llegan como texto con dos decimales y los demás con el esquema de su variable. */
export const esquemaControles = z.object({
  topeDeDescuentoSinPermiso: esquemaDe(CLAVES_DE_CONTROLES.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: esquemaDe(CLAVES_DE_CONTROLES.topeMaximoDeDescuento),
  topeDeGasto: decimalObligatorio(2),
  minutosDeBloqueo: esquemaDe(CLAVES_DE_CONTROLES.minutosDeBloqueo),
  sinExistencia: esquemaDe(CLAVES_DE_CONTROLES.sinExistencia),
  loteVencido: esquemaDe(CLAVES_DE_CONTROLES.loteVencido),
  alExcederElLimiteDeCredito: esquemaDe(CLAVES_DE_CONTROLES.alExcederElLimiteDeCredito),
  arqueoCiego: esquemaDe(CLAVES_DE_CONTROLES.arqueoCiego),
  toleranciaDeCierre: decimalObligatorio(2),
  motivo: z.string().trim().max(500).optional(),
});

export type ControlesSolicitados = z.infer<typeof esquemaControles>;
