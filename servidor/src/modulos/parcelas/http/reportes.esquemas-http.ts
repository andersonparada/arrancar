import { z } from 'zod';
import { LADOS_DE_CONTRATO, CLASES_DE_CONTRATO } from '../dominio/datos-de-contrato.js';
import { USOS_DE_PARCELA } from '../dominio/uso.js';

const fecha = z.iso.date().optional();
const localidadId = z.uuid().optional();

/** Superficie por localidad y uso: la fecha (hoy si falta), una localidad y un uso. */
export const esquemaFiltroDeSuperficie = z.object({
  fecha,
  localidadId,
  uso: z.enum(USOS_DE_PARCELA).optional(),
});

/** Historial de usos: el intervalo (todo si falta), una localidad y un uso. */
export const esquemaFiltroDeHistorialDeUsos = z.object({
  desde: fecha,
  hasta: fecha,
  localidadId,
  uso: z.enum(USOS_DE_PARCELA).optional(),
});

/** Contratos de tenencia: la fecha (hoy si falta), el lado, la clase y una localidad. */
export const esquemaFiltroDeContratosDeReporte = z.object({
  fecha,
  lado: z.enum(LADOS_DE_CONTRATO).optional(),
  clase: z.enum(CLASES_DE_CONTRATO).optional(),
  localidadId,
});

/** Calendario de rentas: el intervalo de vencimientos, el lado, el estado y una localidad. */
export const esquemaFiltroDeCalendarioDeRentas = z.object({
  desde: fecha,
  hasta: fecha,
  lado: z.enum(LADOS_DE_CONTRATO).optional(),
  estado: z.enum(['pendiente', 'documentada', 'omitida']).optional(),
  localidadId,
});

/** Inmuebles y valores: la fecha (hoy si falta), la titularidad y una localidad. */
export const esquemaFiltroDeInmueblesYValores = z.object({
  fecha,
  titularidad: z.enum(['propia', 'copropiedad', 'de_tercero']).optional(),
  localidadId,
});

/** Parcelas sin inmueble o sin medición: una localidad. */
export const esquemaFiltroDeParcelasIncompletas = z.object({ localidadId });

export type FiltroDeSuperficieSolicitado = z.output<typeof esquemaFiltroDeSuperficie>;
export type FiltroDeHistorialDeUsosSolicitado = z.output<typeof esquemaFiltroDeHistorialDeUsos>;
export type FiltroDeContratosDeReporteSolicitado = z.output<typeof esquemaFiltroDeContratosDeReporte>;
export type FiltroDeCalendarioDeRentasSolicitado = z.output<typeof esquemaFiltroDeCalendarioDeRentas>;
export type FiltroDeInmueblesYValoresSolicitado = z.output<typeof esquemaFiltroDeInmueblesYValores>;
export type FiltroDeParcelasIncompletasSolicitado = z.output<typeof esquemaFiltroDeParcelasIncompletas>;
