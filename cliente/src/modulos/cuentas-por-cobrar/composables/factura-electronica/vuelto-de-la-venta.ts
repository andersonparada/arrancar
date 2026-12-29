import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';

/** Lo que hay que devolverle al cliente, o `null` si no hay vuelto. Sin Vue. */
export function vueltoDeLaVenta({ pagos }: { pagos: readonly { vuelto: string | null }[] }): string | null {
  const centavos = pagos.reduce((suma, pago) => suma + (aCentavos(pago.vuelto ?? '0') ?? 0), 0);
  return centavos > 0 ? centavosATexto(centavos) : null;
}
