import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ENTRADAS_A_MANO, MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { CAUSAS_DE_BAJA } from '../dominio/tipos-de-salida.js';

export const esquemaParamsMovimiento = z.object({ movimientoId: z.uuid() });

const cabezas = z.number().int().min(1).max(MAXIMO_DE_CABEZAS);
const cabezasDelDia = z.number().int().min(0).max(MAXIMO_DE_CABEZAS).default(0);
const categoria = textoObligatorio(40);
const claveDeCaptura = z.uuid();

export const esquemaEntrada = z
  .object({
    tipo: opcionObligatoria(ENTRADAS_A_MANO),
    fecha: fechaObligatoria(),
    categoria,
    cabezas,
    pesoTotalKg: decimalOpcional(2),
    detalle: textoOpcional(300),
    claveDeCaptura,
  })
  .strict();

export const esquemaMuertes = z
  .object({
    fecha: fechaObligatoria(),
    categoria: categoria.nullable().default(null),
    muertes: cabezasDelDia,
    descartes: cabezasDelDia,
    causa: z.enum(CAUSAS_DE_BAJA).nullable().default(null),
    detalleDeCausa: textoOpcional(300),
    claveDeCaptura,
  })
  .strict();

export const esquemaPaso = z
  .object({
    loteDestinoId: z.uuid(),
    fecha: fechaObligatoria(),
    categoria,
    categoriaDestino: categoria.nullable().default(null),
    cabezas,
    claveDeCaptura,
  })
  .strict();

export type EntradaSolicitada = z.infer<typeof esquemaEntrada>;
export type MuertesSolicitadas = z.infer<typeof esquemaMuertes>;
export type PasoSolicitado = z.infer<typeof esquemaPaso>;
export type ParamsMovimiento = z.infer<typeof esquemaParamsMovimiento>;
