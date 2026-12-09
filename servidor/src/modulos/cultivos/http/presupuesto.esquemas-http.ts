import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de un renglón del presupuesto; el monto se calcula si vienen cantidad y costo unitario. */
export const esquemaRenglonDePresupuesto = z.object({
  rubroId: idObligatorio(),
  tipoDeLaborId: idOpcional(),
  articuloId: idOpcional(),
  concepto: textoObligatorio(120),
  mes: fechaObligatoria(),
  cantidad: decimalOpcional(4),
  unidad: textoOpcional(20),
  costoUnitario: decimalOpcional(6),
  monto: decimalOpcional(2),
});

export const esquemaCopiaDePresupuesto = z.object({ desdeCicloId: idObligatorio() });

export const esquemaParamsDeRenglon = z.object({ cicloId: z.uuid(), renglonId: z.uuid() });

export type RenglonSolicitado = z.infer<typeof esquemaRenglonDePresupuesto>;
export type CopiaSolicitada = z.infer<typeof esquemaCopiaDePresupuesto>;
export type ParamsDeRenglon = z.infer<typeof esquemaParamsDeRenglon>;
