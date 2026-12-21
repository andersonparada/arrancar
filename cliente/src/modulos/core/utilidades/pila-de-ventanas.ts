/**
 * Pila de ventanas modales abiertas, de la más antigua a la más reciente. Solo la última (la de encima) responde al
 * teclado (Tab y Escape); así dos ventanas abiertas a la vez no se pelean el foco.
 */
export class PilaDeVentanas<T> {
  private readonly ventanas: T[] = [];

  /** Registra una ventana recién abierta (si ya estaba, pasa a ser la de encima). */
  abrir(ventana: T): void {
    this.cerrar(ventana);
    this.ventanas.push(ventana);
  }

  /** Quita una ventana de la pila; no hace nada si no estaba. */
  cerrar(ventana: T): void {
    const posicion = this.ventanas.indexOf(ventana);
    if (posicion >= 0) this.ventanas.splice(posicion, 1);
  }

  /** Dice si la ventana es la de encima. */
  esLaDeEncima(ventana: T): boolean {
    return this.ventanas[this.ventanas.length - 1] === ventana;
  }
}

/** Pila compartida por todas las `VentanaModal` de la aplicación. */
export const pilaDeVentanas = new PilaDeVentanas<symbol>();
