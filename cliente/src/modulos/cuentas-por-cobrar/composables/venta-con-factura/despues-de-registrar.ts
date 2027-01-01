/** Lógica pura: a dónde se va después de registrar. Sin permiso de ver la venta, la ficha no se puede abrir. */
import { rutaDeCobrarAhora, type RutaDeCobrarAhora, type VentaPorCobrar } from './cobrar-ahora';

export interface FacturaRegistrada {
  /** A dónde lleva «Cobrar ahora», si quedó debiendo. */
  cobrar?: RutaDeCobrarAhora | null;
  documento: string;
  avisos: string[];
  /** Si no fue una venta nueva, lo que se dice en vez de «Venta registrada». */
  titulo?: string;
}

export interface Salidas {
  puedeVerLaVenta: () => boolean;
  abrirLaFicha: (ventaId: string, avisos: string[], porCobrar: boolean) => unknown;
  /** Se queda en la pantalla: muestra el resultado y deja el formulario para la siguiente. */
  seguirAqui: (registrada: FacturaRegistrada) => unknown;
}

export function despuesDeRegistrar(
  venta: VentaPorCobrar & {
    id: string;
    avisos?: string[];
    factura?: { tipoDte: string; serie: string; numero: string } | null;
  },
  factura: { tipoDte: string; serie: string; numero: string },
  salidas: Salidas,
): unknown {
  const avisos = venta.avisos ?? [];
  const cobrar = rutaDeCobrarAhora(venta);
  if (salidas.puedeVerLaVenta()) return salidas.abrirLaFicha(venta.id, avisos, !!cobrar);
  // Comprobada después de recargar, el formulario está vacío: lo que vale es la factura que guardó la venta.
  const { tipoDte, serie, numero } = venta.factura ?? factura;
  const documento = `${tipoDte} ${serie.trim()}-${numero.trim()}`;
  return salidas.seguirAqui({ documento, avisos, cobrar });
}
