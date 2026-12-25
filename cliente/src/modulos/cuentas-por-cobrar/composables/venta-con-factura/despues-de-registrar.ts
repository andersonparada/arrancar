/** Lógica pura: a dónde se va después de registrar. Sin permiso de ver la venta, la ficha no se puede abrir. */
export interface FacturaRegistrada {
  documento: string;
  avisos: string[];
}

export interface Salidas {
  puedeVerLaVenta: () => boolean;
  abrirLaFicha: (ventaId: string, avisos: string[]) => unknown;
  /** Se queda en la pantalla: muestra el resultado y deja el formulario para la siguiente. */
  seguirAqui: (registrada: FacturaRegistrada) => unknown;
}

export function despuesDeRegistrar(
  venta: { id: string; avisos?: string[] },
  factura: { tipoDte: string; serie: string; numero: string },
  salidas: Salidas,
): unknown {
  const avisos = venta.avisos ?? [];
  if (salidas.puedeVerLaVenta()) return salidas.abrirLaFicha(venta.id, avisos);
  const documento = `${factura.tipoDte} ${factura.serie.trim()}-${factura.numero.trim()}`;
  return salidas.seguirAqui({ documento, avisos });
}
