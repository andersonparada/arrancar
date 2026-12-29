/**
 * Los guardados de la ficha van en fila, uno detrás de otro: así cada recarga trae lo último y quien necesita lo
 * guardado (aprobar) puede esperarlos.
 */
export function usarGuardados() {
  let cola: Promise<void> = Promise.resolve();
  let fallo = false;

  /** `tarea` devuelve `false` si no se pudo guardar. */
  function encolar(tarea: () => Promise<boolean>): Promise<void> {
    cola = cola.then(tarea).then(
      (bien) => void (fallo ||= !bien),
      () => void (fallo = true),
    );
    return cola;
  }

  /** Espera a todos; `false` si alguno falló desde la última vez que se preguntó. */
  async function esperar(): Promise<boolean> {
    let ultima: Promise<void>;
    do await (ultima = cola);
    while (ultima !== cola);
    const bien = !fallo;
    fallo = false;
    return bien;
  }

  return { encolar, esperar };
}

export type Guardados = ReturnType<typeof usarGuardados>;
