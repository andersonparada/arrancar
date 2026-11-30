import { z } from 'zod';
import {
  enteroObligatorio,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_FISICOS } from '../dominio/linea-de-inventario.js';

const RESULTADOS_QUE_SE_CUENTAN = ['encontrado', 'no_encontrado', 'en_otra_ubicacion'] as const;
const ESTADOS_DEL_INVENTARIO = ['en_curso', 'cerrado', 'anulado'] as const;

/** Forma de lo que llega al abrir un inventario; las reglas las revisan el dominio y el caso de uso. */
export const esquemaInventario = z.object({
  localidadId: idOpcional(),
  fechaDeInicio: fechaOpcional(),
  participantes: textoObligatorio(500),
  observaciones: textoOpcional(500),
});

/** El activo se pide por su id (el del QR) o por su código; lo demás es lo que se halló. */
export const esquemaConteo = z.object({
  activoId: idObligatorio().optional(),
  codigo: textoObligatorio(60).optional(),
  resultado: opcionObligatoria(RESULTADOS_QUE_SE_CUENTAN).optional(),
  cantidadEncontrada: enteroObligatorio().min(0).nullish(),
  localidadEncontradaId: idOpcional(),
  estadoFisico: opcionOpcional(ESTADOS_FISICOS),
  observacion: textoOpcional(300),
  leidoPorQr: z.boolean().optional(),
  descripcion: textoOpcional(300),
});

export const esquemaSobrante = z.object({
  descripcion: textoObligatorio(300),
  codigoLeido: textoOpcional(60),
});

export const esquemaCierreDeInventario = z.object({ confirmarPendientes: z.boolean().default(false) });

export const esquemaAnulacionDeInventario = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeInventarios = z.object({ estado: opcionOpcional(ESTADOS_DEL_INVENTARIO) });

export const esquemaParamsInventario = z.object({ id: z.uuid() });

export type InventarioSolicitado = z.infer<typeof esquemaInventario>;
export type ConteoSolicitado = z.infer<typeof esquemaConteo>;
export type SobranteSolicitado = z.infer<typeof esquemaSobrante>;
export type CierreSolicitadoHttp = z.infer<typeof esquemaCierreDeInventario>;
export type AnulacionDeInventarioSolicitada = z.infer<typeof esquemaAnulacionDeInventario>;
export type FiltrosDeInventarios = z.infer<typeof esquemaFiltrosDeInventarios>;
export type ParamsInventario = z.infer<typeof esquemaParamsInventario>;
