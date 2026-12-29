/** Lógica pura: «Cobrar ahora» tras registrar una factura que quedó debiendo, y el documento que «Cobrar» trae marcado. */
export interface VentaPorCobrar {
  condicion?: string;
  estado?: string;
  clienteId?: string | null;
  factura?: { serie: string; numero: string } | null;
}

export interface DocumentoPorCobrar {
  serie: string;
  numero: string;
}

/** A dónde lleva «Cobrar ahora»; `null` si la venta quedó pagada, se anuló o no tiene cliente. */
export function rutaDeCobrarAhora({ condicion, estado, clienteId, factura }: VentaPorCobrar) {
  if (estado === 'anulada') return null;
  if (!condicion || condicion === 'contado' || !clienteId || !factura) return null;
  const { serie, numero } = factura;
  return { name: 'cuentas-por-cobrar.cobros.nuevo', query: { clienteId, serie, numero } };
}

export type RutaDeCobrarAhora = NonNullable<ReturnType<typeof rutaDeCobrarAhora>>;

/** El documento que pide la ruta, si trae los dos datos. */
export function documentoDeLaRuta({ serie, numero }: Record<string, unknown>): DocumentoPorCobrar | null {
  return typeof serie === 'string' && typeof numero === 'string' ? { serie, numero } : null;
}

const igual = (uno: string | null, otro: string): boolean =>
  (uno ?? '').trim().toLowerCase() === otro.trim().toLowerCase();

/** Lo que «Cobrar» deja marcado del documento: su saldo entero. El monto recibido lo escribe la persona. */
export function aplicadoDelDocumento(
  cargos: { id: string; serie: string | null; numero: string; saldo: string }[],
  documento: DocumentoPorCobrar,
): Record<string, string> {
  return Object.fromEntries(
    cargos
      .filter((cargo) => igual(cargo.serie, documento.serie) && igual(cargo.numero, documento.numero))
      .map((cargo) => [cargo.id, cargo.saldo]),
  );
}
