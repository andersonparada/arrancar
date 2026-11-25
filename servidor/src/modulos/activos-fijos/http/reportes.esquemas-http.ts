import { z } from 'zod';
import { idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { TIPOS_DE_MOVIMIENTO } from '../aplicacion/puertos/consultas-de-reportes.js';
import { ESTADOS_DE_ACTIVO, TIPOS_DE_REGISTRO } from '../dominio/tipos-de-activo.js';

/** Un mes: siempre su primer día (`aaaa-mm-01`). */
const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'Escriba el primer día del mes (aaaa-mm-01).');
const fecha = z.iso.date('Escriba una fecha válida (aaaa-mm-dd).');
const id = idObligatorio().optional();
const booleanoDeConsulta = z.enum(['true', 'false']).transform((valor) => valor === 'true');
const texto = z.string().trim().max(150).optional();

/** Los filtros de los reportes llegan en la consulta (`?corte=2026-09-01&claseId=…`); el Excel lleva los mismos. */
export const esquemaFiltroDeRegistro = z.object({
  corte: mes.optional(),
  claseId: id,
  localidadId: id,
  estado: z.enum(ESTADOS_DE_ACTIVO).optional(),
});

export const esquemaFiltroDeDepreciacion = z.object({
  desde: mes,
  hasta: mes,
  libro: z.enum(['contable', 'fiscal']).optional(),
});

export const esquemaFiltroDelCuadro = z.object({
  corte: mes.optional(),
  anio: z.coerce.number().int().min(2000).max(2200).optional(),
});

export const esquemaFiltroPorUbicacion = z.object({ localidadId: id, departamentoId: id, responsable: texto });

export const esquemaFiltroDeMovimientos = z.object({
  desde: fecha,
  hasta: fecha,
  tipo: z.enum(TIPOS_DE_MOVIMIENTO).optional(),
});

export const esquemaFiltroDeRevision = z.object({ corte: mes.optional() });

export const esquemaFiltroDeExistencias = z.object({
  claseId: id,
  localidadId: id,
  tipoDeRegistro: z.enum(TIPOS_DE_REGISTRO).optional(),
  soloEnBodega: booleanoDeConsulta.optional(),
});

export const esquemaFiltroDeBodega = z.object({
  claseId: id,
  localidadId: id,
  mesesMinimos: z.coerce.number().int().min(0).max(1200).optional(),
});

export const esquemaFiltroDeResponsiva = z.object({ responsable: texto, responsableUsuarioId: id, localidadId: id });

export type FiltroDeRegistroSolicitado = z.infer<typeof esquemaFiltroDeRegistro>;
export type FiltroDeDepreciacionSolicitado = z.infer<typeof esquemaFiltroDeDepreciacion>;
export type FiltroDelCuadroSolicitado = z.infer<typeof esquemaFiltroDelCuadro>;
export type FiltroPorUbicacionSolicitado = z.infer<typeof esquemaFiltroPorUbicacion>;
export type FiltroDeMovimientosSolicitado = z.infer<typeof esquemaFiltroDeMovimientos>;
export type FiltroDeRevisionSolicitado = z.infer<typeof esquemaFiltroDeRevision>;
export type FiltroDeExistenciasSolicitado = z.infer<typeof esquemaFiltroDeExistencias>;
export type FiltroDeBodegaSolicitado = z.infer<typeof esquemaFiltroDeBodega>;
export type FiltroDeResponsivaSolicitado = z.infer<typeof esquemaFiltroDeResponsiva>;
