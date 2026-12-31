import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLASES_DE_CAMBIO, LARGO_DEL_MOTIVO } from '../dominio/cambios.js';
import { LARGO_DEL_NOMBRE_DE_PRESUPUESTO, MAXIMO_DE_MESES } from '../dominio/presupuesto.js';
import { LARGO_DE_LA_DESCRIPCION, MAXIMO_DE_MESES_PARA_PAGAR } from '../dominio/renglon.js';

/** Forma de lo que llega; las reglas de negocio las revisa el dominio. */
export const esquemaPresupuesto = z.object({
  nombre: textoObligatorio(LARGO_DEL_NOMBRE_DE_PRESUPUESTO),
  mesInicial: fechaObligatoria(),
  meses: enteroObligatorio().min(1).max(MAXIMO_DE_MESES),
});

export const esquemaRenglon = z.object({
  rubroId: idObligatorio(),
  mes: fechaObligatoria(),
  descripcion: textoOpcional(LARGO_DE_LA_DESCRIPCION),
  cantidad: decimalOpcional(4),
  costoUnitario: decimalOpcional(6),
  monto: decimalOpcional(2),
  mesesParaPagar: enteroObligatorio()
    .min(0)
    .max(MAXIMO_DE_MESES_PARA_PAGAR)
    .nullish()
    .transform((meses) => meses ?? 0),
});

/** Lo más que entra de una vez: veinticuatro meses caben de sobra. */
const MAXIMO_POR_LOTE = 500;

export const esquemaLote = z.object({
  agregar: z.array(esquemaRenglon).max(MAXIMO_POR_LOTE).default([]),
  quitar: z.array(z.uuid().toLowerCase()).max(MAXIMO_POR_LOTE).default([]),
  /** La genera quien envía: repetir el mismo envío no agrega otra vez. */
  claveDeIdempotencia: idOpcional(),
});

export const esquemaAprobacion = z.object({ esPrincipal: z.boolean().optional() });

export const esquemaPrincipal = z.object({ esPrincipal: z.boolean(), motivo: textoOpcional(LARGO_DEL_MOTIVO) });

export const esquemaCambio = z.object({
  clase: opcionObligatoria(CLASES_DE_CAMBIO),
  renglonId: idObligatorio(),
  renglonDestinoId: idOpcional(),
  monto: decimalObligatorio(2),
  motivo: textoOpcional(LARGO_DEL_MOTIVO),
  /** La genera quien envía, una por cambio: un reintento con la misma no lo repite. */
  claveDeIdempotencia: idOpcional(),
});

export const esquemaNoPrevisto = z.object({
  ...esquemaRenglon.pick({ rubroId: true, mes: true, descripcion: true, mesesParaPagar: true }).shape,
  monto: decimalObligatorio(2),
  renglonOrigenId: idOpcional(),
  motivo: textoOpcional(LARGO_DEL_MOTIVO),
  claveDeIdempotencia: idOpcional(),
});

export const esquemaCopia = z.object({
  nombre: textoObligatorio(LARGO_DEL_NOMBRE_DE_PRESUPUESTO),
  mesInicial: fechaObligatoria(),
});

export const esquemaParamsPresupuesto = z.object({ presupuestoId: z.uuid() });
export const esquemaParamsRenglon = z.object({ presupuestoId: z.uuid(), renglonId: z.uuid() });

export type PresupuestoSolicitado = z.infer<typeof esquemaPresupuesto>;
export type RenglonSolicitado = z.infer<typeof esquemaRenglon>;
export type LoteSolicitado = z.infer<typeof esquemaLote>;
export type AprobacionSolicitada = z.infer<typeof esquemaAprobacion>;
export type PrincipalSolicitado = z.infer<typeof esquemaPrincipal>;
export type CambioSolicitado = z.infer<typeof esquemaCambio>;
export type NoPrevistoSolicitado = z.infer<typeof esquemaNoPrevisto>;
export type CopiaSolicitada = z.infer<typeof esquemaCopia>;
export type ParamsPresupuesto = z.infer<typeof esquemaParamsPresupuesto>;
export type ParamsRenglon = z.infer<typeof esquemaParamsRenglon>;
