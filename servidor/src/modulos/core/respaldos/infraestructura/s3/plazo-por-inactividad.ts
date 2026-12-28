/**
 * Límite para una transferencia larga: corta solo si pasa demasiado tiempo sin llegar nada, por mucho que dure en
 * total. Un límite a toda la petición cortaría siempre la descarga de una copia grande.
 */
export class PlazoPorInactividad {
  private readonly control = new AbortController();

  constructor(private readonly milisegundos: number) {}

  get senal(): AbortSignal {
    return this.control.signal;
  }

  /** Espera lo que sigue; si no llega a tiempo, aborta la petición. */
  async esperar<T>(promesa: Promise<T>): Promise<T> {
    const cortar = (): void => this.control.abort(new DOMException('Dejaron de llegar datos.', 'TimeoutError'));
    const reloj = setTimeout(cortar, this.milisegundos);
    try {
      return await promesa;
    } finally {
      clearTimeout(reloj);
    }
  }

  /** El cuerpo trozo a trozo. Lo que tarde quien los recibe no cuenta. */
  async *trozos(cuerpo: ReadableStream<Uint8Array>): AsyncIterable<Uint8Array> {
    const lector = cuerpo.getReader();
    try {
      for (;;) {
        const { done, value } = await this.esperar(lector.read());
        if (done) return;
        yield value;
      }
    } finally {
      await lector.cancel().catch(() => undefined);
    }
  }
}
