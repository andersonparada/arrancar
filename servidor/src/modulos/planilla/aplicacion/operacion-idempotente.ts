import type { RegistroDeOperaciones } from './puertos/registro-de-operaciones.js';

/**
 * Corre la operación una sola vez por clave: si la clave ya se usó para la misma operación y el mismo usuario devuelve lo que respondió;
 * si no, la corre y guarda su resultado en la misma transacción. Sin clave, solo la corre.
 */
export async function ejecutarUnaVez<Resultado>(
  registro: RegistroDeOperaciones,
  {
    empresaId,
    usuarioId,
    clave,
    operacion,
    resumen,
  }: { empresaId: string; usuarioId: string; clave: string | undefined; operacion: string; resumen?: string },
  accion: () => Promise<Resultado>,
): Promise<Resultado> {
  if (clave === undefined) return accion();
  const acotada = `${operacion}:${usuarioId}`;
  const previo = await registro.buscar(clave, acotada, resumen);
  if (previo !== null) return previo as Resultado;
  const resultado = await accion();
  await registro.guardar(empresaId, { clave, operacion: acotada, resultado, resumen });
  return resultado;
}
