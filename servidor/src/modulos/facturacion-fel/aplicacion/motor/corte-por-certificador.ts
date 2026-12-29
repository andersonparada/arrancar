export const FALLOS_PARA_CORTAR = 5;
export const MINUTOS_DE_CORTE = 5;

interface Cuenta {
  seguidos: number;
  hasta: number;
}

/**
 * Corte automático (Circuit Breaker): tras varios fallos seguidos de un certificador, un rato sin mandarle nada. Al
 * reabrir, un solo fallo vuelve a cortar.
 */
export class CortePorCertificador {
  private readonly cuentas = new Map<string, Cuenta>();

  anotar(certificador: string, fallo: boolean, ahora = Date.now()): void {
    if (!fallo) {
      this.cuentas.delete(certificador);
      return;
    }
    const seguidos = (this.cuentas.get(certificador)?.seguidos ?? 0) + 1;
    const hasta = seguidos >= FALLOS_PARA_CORTAR ? ahora + MINUTOS_DE_CORTE * 60_000 : 0;
    this.cuentas.set(certificador, { seguidos, hasta });
  }

  cortados(ahora = Date.now()): string[] {
    return [...this.cuentas].filter(([, { hasta }]) => hasta > ahora).map(([certificador]) => certificador);
  }
}
