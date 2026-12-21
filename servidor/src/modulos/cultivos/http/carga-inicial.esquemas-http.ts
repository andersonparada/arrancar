import { z } from 'zod';
import { decimalObligatorio, fechaObligatoria, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** El costo acumulado de un ciclo al corte: un renglón por rubro. */
export const esquemaSaldoInicial = z.object({
  fechaDeCorte: fechaObligatoria(),
  renglones: z
    .array(z.object({ rubroId: idObligatorio(), monto: decimalObligatorio(2) }))
    .min(1, 'Escriba al menos un rubro con su costo.')
    .max(100),
});

/** La plantación que ya producía al empezar y el activo que ya estaba en Activos fijos. */
export const esquemaActivoExistente = z.object({
  activoFijoId: idObligatorio(),
  fechaDeInicioDeProduccion: fechaObligatoria(),
});

export type SaldoInicialSolicitado = z.infer<typeof esquemaSaldoInicial>;
export type ActivoExistenteSolicitado = z.infer<typeof esquemaActivoExistente>;
