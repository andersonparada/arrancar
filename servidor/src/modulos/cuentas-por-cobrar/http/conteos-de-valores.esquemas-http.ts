import { z } from 'zod';
import { DESTINOS_DEL_FALTANTE, TIPOS_DE_AJUSTE_DE_CONTEO } from '../dominio/conteos/tipos-de-ajuste.js';
import { montoEscrito, textoQueLaBaseGuarda } from './textos-del-dinero-guardado.js';

export const esquemaParamsDeConteo = z.object({ id: z.uuid() });
export type ParamsDeConteo = z.infer<typeof esquemaParamsDeConteo>;

export const esquemaListarConteos = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListarConteosSolicitado = z.infer<typeof esquemaListarConteos>;

/** Estricto: la fecha y lo esperado los pone el servidor, mandarlos se rechaza. */
export const esquemaContarElDinero = z.strictObject({
  // Con menos cifras que la columna, la diferencia cabe aunque lo esperado sea negativo: no delata el saldo.
  efectivo: montoEscrito(10),
  contadoPor: textoQueLaBaseGuarda(150).optional(),
  claveDeIdempotencia: z.uuid().optional(),
});
export type ContarElDineroSolicitado = z.infer<typeof esquemaContarElDinero>;

/** El monto no se manda: es la diferencia del conteo. */
export const esquemaRegistrarAjuste = z.strictObject({
  tipo: z.enum(TIPOS_DE_AJUSTE_DE_CONTEO),
  motivo: textoQueLaBaseGuarda(300).min(1, 'Escriba el motivo.'),
  destinoDelFaltante: z.enum(DESTINOS_DEL_FALTANTE).optional(),
  delDueno: montoEscrito().optional(),
});
export type RegistrarAjusteSolicitado = z.infer<typeof esquemaRegistrarAjuste>;

export const esquemaAnularAjuste = z.object({ motivo: textoQueLaBaseGuarda(300).min(1, 'Escriba el motivo.') });
export type AnularAjusteSolicitado = z.infer<typeof esquemaAnularAjuste>;
