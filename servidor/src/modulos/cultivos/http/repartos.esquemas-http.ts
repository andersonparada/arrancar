import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

const booleanoDeTexto = z
  .enum(['true', 'false'])
  .optional()
  .transform((valor) => (valor === undefined ? undefined : valor === 'true'));

/** Lo que recibe un ciclo cuando el usuario corrige el reparto a mano. */
const esquemaLineaDeReparto = z.object({ cicloId: idObligatorio(), monto: decimalObligatorio(2) });

/**
 * Un reparto de la bolsa común: la localidad, el mes (el primer día), el rubro al que cae el costo en los ciclos y,
 * si se quiere, el monto y las líneas escritas a mano. Sin líneas, el servidor reparte por la base de la empresa.
 */
export const esquemaReparto = z.object({
  localidadId: idObligatorio(),
  mes: fechaObligatoria(),
  rubroId: idObligatorio(),
  monto: decimalOpcional(2),
  deCierre: z.boolean().default(false),
  lineas: z
    .array(esquemaLineaDeReparto)
    .max(500)
    .nullish()
    .transform((lineas) => lineas ?? null),
});

export const esquemaAnulacionDeReparto = z.object({ motivo: textoObligatorio(300) });

export const esquemaPropuestaDeReparto = z.object({
  localidadId: idObligatorio(),
  mes: fechaObligatoria(),
  deCierre: booleanoDeTexto,
});

export const esquemaFiltrosDeRepartos = z.object({
  localidadId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  incluirAnulados: booleanoDeTexto,
});

export const esquemaParamsReparto = z.object({ repartoId: z.uuid() });

export type RepartoSolicitado = z.infer<typeof esquemaReparto>;
export type AnulacionDeRepartoSolicitada = z.infer<typeof esquemaAnulacionDeReparto>;
export type PropuestaDeRepartoSolicitada = z.infer<typeof esquemaPropuestaDeReparto>;
export type FiltrosDeRepartosSolicitados = z.infer<typeof esquemaFiltrosDeRepartos>;
export type ParamsReparto = z.infer<typeof esquemaParamsReparto>;
