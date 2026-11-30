import { enteroObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Cuántas cuotas faltan por facturar en una compra del saldo inicial de una tarjeta: de 1 a 60, o ninguna. */
export const cuotasPendientesOpcionales = () =>
  enteroObligatorio()
    .min(1, 'Las cuotas deben ser de 1 a 60.')
    .max(60, 'Las cuotas deben ser de 1 a 60.')
    .nullish()
    .transform((valor) => valor ?? null);
