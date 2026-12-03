import { DemasiadosIntentosDeAutorizacion } from '../../dominio/errores-de-funciones.js';

interface Opciones {
  maximo?: number;
  ventanaEnMs?: number;
  ahora?: () => number;
}

const LARGO_MAXIMO_DE_LLAVE = 64;

/**
 * Cuenta los intentos fallidos de autorizar con un usuario, **sea quien sea que los pida** (OWASP, «Login Throttling»):
 * el límite por quien pide solo frena a un atacante, no a varios sobre la misma víctima. Vive en la memoria del
 * proceso, como el resto de límites de la API; las llaves se recortan y se podan al vencer para no crecer sin tope.
 */
export class LimiteDeFallosPorUsuario {
  private readonly fallos = new Map<string, number[]>();
  private readonly maximo: number;
  private readonly ventanaEnMs: number;
  private readonly ahora: () => number;

  constructor({ maximo = 5, ventanaEnMs = 15 * 60_000, ahora = Date.now }: Opciones = {}) {
    this.maximo = maximo;
    this.ventanaEnMs = ventanaEnMs;
    this.ahora = ahora;
  }

  /** @throws DemasiadosIntentosDeAutorizacion si ese usuario ya acumuló el máximo de fallos en la ventana. */
  exigirDisponible(usuario: string): void {
    const recientes = this.recientes(usuario);
    if (recientes.length < this.maximo) return;
    const faltaEnMs = recientes[0]! + this.ventanaEnMs - this.ahora();
    throw new DemasiadosIntentosDeAutorizacion(Math.max(1, Math.ceil(faltaEnMs / 1000)));
  }

  registrarFallo(usuario: string): void {
    const llave = this.llave(usuario);
    this.podar();
    this.fallos.set(llave, [...this.recientes(usuario), this.ahora()]);
  }

  private recientes(usuario: string): number[] {
    const desde = this.ahora() - this.ventanaEnMs;
    return (this.fallos.get(this.llave(usuario)) ?? []).filter((momento) => momento > desde);
  }

  private podar(): void {
    for (const llave of [...this.fallos.keys()]) {
      if (this.recientes(llave).length === 0) this.fallos.delete(llave);
    }
  }

  private llave(usuario: string): string {
    return usuario.trim().toLowerCase().slice(0, LARGO_MAXIMO_DE_LLAVE);
  }
}
