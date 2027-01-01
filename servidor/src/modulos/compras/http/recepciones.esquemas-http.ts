import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroObligatorio,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_LINEAS } from '../dominio/linea-de-orden.js';
import { LARGO_DE_LOS_TEXTOS } from '../dominio/reglas-de-la-orden.js';

const loteNuevo = z.object({
  codigo: textoObligatorio(40),
  fechaDeVencimiento: fechaOpcional(),
  fechaDeFabricacion: fechaOpcional(),
});

const linea = z
  .object({
    lineaDeOrdenId: idObligatorio(),
    cantidad: decimalObligatorio(4),
    cantidadRechazada: decimalOpcional(4).transform((valor) => valor ?? '0'),
    loteId: idOpcional(),
    loteNuevo: loteNuevo.nullish().default(null),
  })
  .refine((l) => !(l.loteId && l.loteNuevo), 'Elija un lote o escriba uno nuevo, no los dos.');

export const esquemaRecepcion = z.object({
  revision: enteroObligatorio().min(1),
  fecha: fechaObligatoria(),
  bodegaId: idOpcional(),
  recibio: textoOpcional(150),
  numeroDeVale: textoOpcional(60),
  observaciones: textoOpcional(LARGO_DE_LOS_TEXTOS),
  /** La pantalla genera la clave al abrirse: con mala señal el reintento no duplica. */
  claveDeIdempotencia: z.uuid(),
  lineas: z.array(linea).min(1, 'Escriba cuánto llegó de al menos una cosa.').max(MAXIMO_DE_LINEAS),
});

export const esquemaParamsRecepcion = z.object({ recepcionId: z.uuid().toLowerCase() });

export type RecepcionSolicitada = z.infer<typeof esquemaRecepcion>;
export type ParamsRecepcion = z.infer<typeof esquemaParamsRecepcion>;
