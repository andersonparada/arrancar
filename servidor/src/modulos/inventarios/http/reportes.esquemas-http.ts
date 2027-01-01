import { z } from 'zod';
import { fechaObligatoria, opcionOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { TIPOS_DE_INVENTARIO } from '../dominio/tipos-de-inventario.js';

const periodo = z.object({
  desde: fechaObligatoria(),
  hasta: fechaObligatoria(),
  bodegaId: z.uuid().optional(),
});

const alReves = (filtros: { desde: string; hasta: string }) => filtros.desde <= filtros.hasta;
const MENSAJE_DEL_PERIODO = { message: 'La fecha inicial no puede ser posterior a la final.', path: ['desde'] };

/** Los filtros de cada reporte (§13), tal como llegan en la dirección. */
export const esquemasDeReportes = {
  kardex: z.object({
    articuloId: z.uuid('Elija un artículo.'),
    bodegaId: z.uuid().optional(),
    desde: fechaObligatoria().optional(),
    hasta: fechaObligatoria().optional(),
  }),
  existenciasValuadas: z.object({
    corte: fechaObligatoria(),
    bodegaId: z.uuid().optional(),
    tipoDeInventario: opcionOpcional(TIPOS_DE_INVENTARIO),
    categoriaId: z.uuid().optional(),
  }),
  semestral: z.object({
    anio: z.coerce.number().int().min(1900).max(9999),
    semestre: z.coerce.number().int().min(1).max(2),
  }),
  libroDeInventarios: z.object({ anio: z.coerce.number().int().min(1900).max(9999) }),
  articulosPorVencer: z.object({
    dias: z.coerce.number().int().min(0).max(3650).optional(),
    bodegaId: z.uuid().optional(),
  }),
  rotacion: periodo
    .extend({ sinMovimientoMeses: z.coerce.number().int().min(1).max(120).optional() })
    .refine(alReves, MENSAJE_DEL_PERIODO),
  consumosPorDestino: periodo.refine(alReves, MENSAJE_DEL_PERIODO),
  ajustesYFaltantes: periodo.refine(alReves, MENSAJE_DEL_PERIODO),
  cuadreDelKardex: z.object({}),
  recibidoSinFactura: z.object({ corte: fechaObligatoria() }),
  consumidoSinFactura: z.object({ anio: z.coerce.number().int().min(1900).max(9999) }),
  faltantesEnConteos: periodo.refine(alReves, MENSAJE_DEL_PERIODO),
};

export type ClaveDeReporteHttp = keyof typeof esquemasDeReportes;
