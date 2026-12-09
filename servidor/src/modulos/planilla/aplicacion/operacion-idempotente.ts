import type { RegistroDeOperaciones } from './puertos/registro-de-operaciones.js';

/**
 * Corre la operación una sola vez por clave: si la clave ya se usó para la misma operación devuelve lo que respondió;
 * si no, la corre y guarda su resultado en la misma transacción. Sin clave, solo la corre.
 */
export async function ejecutarUnaVez<Resultado>(
  registro: RegistroDeOperaciones,
  { empresaId, clave, operacion }: { empresaId: string; clave: string | undefined; operacion: string },
  accion: () => Promise<Resultado>,
): Promise<Resultado> {
  if (clave === undefined) return accion();
  const previo = await registro.buscar(clave, operacion);
  if (previo !== null) return previo as Resultado;
  const resultado = await accion();
  await registro.guardar(empresaId, { clave, operacion, resultado });
  return resultado;
}
