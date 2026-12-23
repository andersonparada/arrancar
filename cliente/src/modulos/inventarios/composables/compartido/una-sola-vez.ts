/** Ignora las llamadas que llegan mientras la anterior no termina: un doble clic o un doble Enter no envían dos veces. */
export function unaSolaVez<Argumento>(
  accion: (argumento: Argumento) => Promise<void>,
): (argumento: Argumento) => Promise<void> {
  let ocupado = false;
  return async (argumento) => {
    if (ocupado) return;
    ocupado = true;
    try {
      await accion(argumento);
    } finally {
      ocupado = false;
    }
  };
}
