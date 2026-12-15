import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_BAJA, CLASES_DE_DOCUMENTO, TIPOS_DE_BAJA } from '../dominio/tipos-de-salida.js';
import { forzarRetiro } from './leche.esquemas-http.js';

const TIPOS_SIN_VENTA = [
  'muerte',
  'robo',
  'extravio',
  'consumo_interno',
  'donacion',
  'devolucion_al_propietario',
] as const;

/** Forma de lo que llega al dar de baja un animal; la venta tiene su propia ruta. Las reglas las revisa el dominio. */
export const esquemaBaja = z
  .object({
    animalId: z.uuid(),
    fecha: fechaObligatoria(),
    tipo: opcionObligatoria(TIPOS_SIN_VENTA),
    causa: opcionOpcional(CAUSAS_DE_BAJA),
    detalleDeCausa: textoOpcional(300),
    pesoKg: decimalOpcional(2),
    observaciones: textoOpcional(500),
    forzarRetiro,
  })
  .strict();

export const esquemaParamsBaja = z.object({ bajaId: z.uuid() });

export const esquemaFiltroDeBajas = z.object({
  localidadId: z.uuid().optional(),
  tipo: opcionObligatoria(TIPOS_DE_BAJA).optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
  sinSoporte: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
});

/** Un documento de respaldo de una baja, compra, venta o traslado (el archivo llega con GAN-AR). */
export const esquemaDocumentoDeRespaldo = z
  .object({
    clase: opcionObligatoria(CLASES_DE_DOCUMENTO),
    numero: textoObligatorio(60),
    fecha: fechaObligatoria(),
    emitidoPor: textoObligatorio(120),
  })
  .strict();

export const esquemaParamsDocumento = z.object({ documentoId: z.uuid() });

export type BajaSolicitada = z.infer<typeof esquemaBaja>;
export type ParamsBaja = z.infer<typeof esquemaParamsBaja>;
export type FiltroDeBajasSolicitado = z.infer<typeof esquemaFiltroDeBajas>;
export type DocumentoDeRespaldoSolicitado = z.infer<typeof esquemaDocumentoDeRespaldo>;
export type ParamsDocumento = z.infer<typeof esquemaParamsDocumento>;
