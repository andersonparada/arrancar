import { z } from 'zod';
import { CUALES_ORDENES, REPORTES_DE_COMPRAS } from '../aplicacion/dto/reporte.dto.js';

const fecha = z.iso.date().optional();

export const esquemaDelReporte = z.object({ reporte: z.enum(REPORTES_DE_COMPRAS) });

export const esquemaDelFiltro = z
  .object({ cuales: z.enum(CUALES_ORDENES).default('pendientes'), desde: fecha, hasta: fecha })
  .refine(({ desde, hasta }) => !desde || !hasta || desde <= hasta, {
    message: 'La fecha inicial no puede ser después de la final.',
    path: ['hasta'],
  });

export type ParamsDelReporte = z.infer<typeof esquemaDelReporte>;
export type FiltroSolicitado = z.infer<typeof esquemaDelFiltro>;
