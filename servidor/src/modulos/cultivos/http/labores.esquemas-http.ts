import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  dpiOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const esquemaTrabajador = z.object({
  jornaleroId: idOpcional(),
  nombre: textoOpcional(120),
  dpi: dpiOpcional,
  jornales: decimalObligatorio(2),
  afiliadoIgss: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null),
});

/** Forma de una labor: los jornales en medios (0.5, 1, 1.5…) y, si hay detalle, un renglón por trabajador. */
export const esquemaLabor = z.object({
  cicloId: idObligatorio(),
  parcelaId: idOpcional(),
  fecha: fechaObligatoria(),
  tipoDeLaborId: idObligatorio(),
  rubroId: idOpcional(),
  jornales: decimalObligatorio(2),
  jornalesConIgss: decimalOpcional(2),
  tarifa: decimalOpcional(2),
  trabajadores: z.array(esquemaTrabajador).max(200).default([]),
  activoFijoId: idOpcional(),
  horasDeMaquina: decimalOpcional(2),
  areaTrabajadaM2: decimalOpcional(2),
  observaciones: textoOpcional(300),
});

export const esquemaAnulacionDeLabor = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeLabores = z.object({
  cicloId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  tipoDeLaborId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  incluirAnuladas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => (valor === undefined ? undefined : valor === 'true')),
});

export const esquemaParamsLabor = z.object({ laborId: z.uuid() });

export type LaborSolicitada = z.infer<typeof esquemaLabor>;
export type AnulacionDeLaborSolicitada = z.infer<typeof esquemaAnulacionDeLabor>;
export type FiltrosDeLaboresSolicitados = z.infer<typeof esquemaFiltrosDeLabores>;
export type ParamsLabor = z.infer<typeof esquemaParamsLabor>;
