import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

const booleanoDeTexto = z
  .enum(['true', 'false'])
  .optional()
  .transform((valor) => (valor === undefined ? undefined : valor === 'true'));

/** Un activo que se carga: sin ciclo va a su campaña (plantación) o a la bolsa; sin monto, todo lo que falta. */
const esquemaCargo = z.object({
  activoFijoId: idObligatorio(),
  cicloId: idOpcional(),
  rubroId: idOpcional(),
  monto: decimalOpcional(2),
});

/** Los activos de una localidad y un mes (el primer día) que se cargan juntos, todo o nada. */
export const esquemaCargosDeDepreciacion = z.object({
  localidadId: idObligatorio(),
  mes: fechaObligatoria(),
  cargos: z.array(esquemaCargo).min(1).max(200),
});

export const esquemaAnulacionDeCargo = z.object({ motivo: textoObligatorio(300) });

export const esquemaPropuestaDeCargos = z.object({ localidadId: idObligatorio(), mes: fechaObligatoria() });

export const esquemaFiltrosDeCargos = z.object({
  localidadId: z.uuid().optional(),
  mes: z.iso.date().optional(),
  activoFijoId: z.uuid().optional(),
  cicloId: z.uuid().optional(),
  incluirAnulados: booleanoDeTexto,
});

export const esquemaParamsCargo = z.object({ cargoId: z.uuid() });

export type CargosSolicitados = z.infer<typeof esquemaCargosDeDepreciacion>;
export type AnulacionDeCargoSolicitada = z.infer<typeof esquemaAnulacionDeCargo>;
export type PropuestaDeCargosSolicitada = z.infer<typeof esquemaPropuestaDeCargos>;
export type FiltrosDeCargosSolicitados = z.infer<typeof esquemaFiltrosDeCargos>;
export type ParamsCargo = z.infer<typeof esquemaParamsCargo>;
