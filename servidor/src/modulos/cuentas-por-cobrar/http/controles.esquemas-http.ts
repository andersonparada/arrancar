import { z } from 'zod';
import { decimalObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { configuracionDeCuentasPorCobrar } from '../configuracion.js';
import { CLAVES_DE_CONTROLES } from '../dominio/controles-de-ventas.js';
import { esquemaSegundaPersona } from './funciones.esquemas-http.js';

/** El esquema de la variable de configuración de cada control: el mismo que la valida al guardarla. */
const esquemaDe = (clave: string) =>
  configuracionDeCuentasPorCobrar.find((variable) => variable.clave === clave)!.esquema;

/** Los controles, el motivo y la segunda persona; los montos llegan como texto con dos decimales y los demás con el esquema de su variable. */
export const esquemaControles = z.object({
  topeDeDescuentoSinPermiso: esquemaDe(CLAVES_DE_CONTROLES.topeDeDescuentoSinPermiso),
  topeMaximoDeDescuento: esquemaDe(CLAVES_DE_CONTROLES.topeMaximoDeDescuento),
  topeDeGasto: decimalObligatorio(2),
  topeDeCobroDirecto: decimalObligatorio(2),
  minutosDeBloqueo: esquemaDe(CLAVES_DE_CONTROLES.minutosDeBloqueo),
  sinExistencia: esquemaDe(CLAVES_DE_CONTROLES.sinExistencia),
  loteVencido: esquemaDe(CLAVES_DE_CONTROLES.loteVencido),
  alExcederElLimiteDeCredito: esquemaDe(CLAVES_DE_CONTROLES.alExcederElLimiteDeCredito),
  arqueoCiego: esquemaDe(CLAVES_DE_CONTROLES.arqueoCiego),
  toleranciaDeCierre: decimalObligatorio(2),
  /** Los dos de la devolución de ventas: si faltan, se quedan como están. */
  montoDeDevolucionSinAutorizacion: decimalObligatorio(2).optional(),
  diasParaAceptarDevoluciones: esquemaDe(CLAVES_DE_CONTROLES.diasParaAceptarDevoluciones).optional(),
  motivo: z.string().trim().max(500).optional(),
  /** Quien autoriza subir un tope, identificado en el momento; solo hace falta si hay otra persona con el permiso. */
  segundaPersona: esquemaSegundaPersona.optional(),
});

export type ControlesSolicitados = z.infer<typeof esquemaControles>;
