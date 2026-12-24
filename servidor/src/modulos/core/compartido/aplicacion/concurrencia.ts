/**
 * Una transacción usa una sola conexión y `pg` no admite (desde la 9) dos consultas a la vez sobre ella. Por eso
 * `Promise.all` está prohibido en los módulos (`eslint.config.js`): las consultas se esperan una tras otra, con `await`
 * o, si vienen de una lista, con {@link unoPorUno}.
 */
export async function unoPorUno<Elemento, Resultado>(
  elementos: readonly Elemento[],
  tarea: (elemento: Elemento, posicion: number) => PromiseLike<Resultado>,
): Promise<Resultado[]> {
  const resultados: Resultado[] = [];
  for (const [posicion, elemento] of elementos.entries()) resultados.push(await tarea(elemento, posicion));
  return resultados;
}

/**
 * Dos trabajos que sí conviene correr a la vez porque **como mucho uno consulta la base** (cifrar, procesar una imagen,
 * llamar a otro servidor). Si los dos consultan, no sirve: espérelos uno tras otro.
 */
export function aLaVezSinCompartirConexion<Primero, Segundo>(
  primero: PromiseLike<Primero> | Primero,
  segundo: PromiseLike<Segundo> | Segundo,
): Promise<[Primero, Segundo]> {
  // eslint-disable-next-line no-restricted-properties -- es el único sitio: quien llama asegura que no comparten conexión.
  return Promise.all([primero, segundo]);
}
