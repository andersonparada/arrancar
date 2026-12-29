/** Qué se dice antes de anular una venta y qué se firma, a partir de lo que responde el servidor. Sin Vue. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosParaAnularVenta } from '../servicios/ventas.api';
import type { DevolucionPedida, ParteDeDevolucion } from '../servicios/tipos-de-anulacion-de-venta';
import { pideQuienRecibio } from './regreso-del-dinero';
import type { AceptacionPedida } from './aceptacion-de-devolucion';

const DESTINOS: Record<DatosParaAnularVenta['pagos'][number]['destino'], string> = {
  deja_de_contar: 'deja de contar en el turno',
  se_devuelve: 'sale como devolución del turno abierto hoy (el cierre anterior no cambia)',
  se_entrega: 'se le devuelve al cliente',
};

/** Por qué este usuario no puede anularla ahora; `null` si puede. */
export function razonParaNoAnularLaVenta(datos: DatosParaAnularVenta): string | null {
  // Fuera de plazo, con notas o con devoluciones: lo dice el servidor.
  if (datos.certificada?.razonParaNo) return datos.certificada.razonParaNo;
  if (datos.faltaPermiso) return 'Es de un día o turno ya cerrado: la anula quien tenga ese permiso especial.';
  if (!datos.necesitaTurno || datos.turnoId) return null;
  const abrir = datos.cajaEncendida ? 'Abra' : 'Encienda la función Caja y abra';
  return `El turno del pago ya se cerró. ${abrir} un turno en la misma caja para devolver el dinero.`;
}

/** Qué pasará con cada pago, en frases. */
export function destinoDeLosPagos(datos: DatosParaAnularVenta): string[] {
  const frases = datos.pagos.map((p) => `${p.medio} ${formatearMonto(p.monto)}: ${DESTINOS[p.destino]}.`);
  if (datos.devuelveCheque) {
    frases.push('Devuelva el mismo cheque. Si ya se depositó, hay que devolver por otro medio y todavía no se puede.');
  }
  return frases;
}

/** Lo que debe aceptar quien responde por el turno de hoy; `null` si no sale dinero de su turno. */
export function aceptacionDeLaVenta(
  datos: DatosParaAnularVenta,
  venta: { id: string; cajaId: string },
): AceptacionPedida | null {
  const salidas = datos.pagos.filter((pago) => pago.destino === 'se_devuelve');
  if (!datos.turnoId || !datos.responsable || salidas.length === 0) return null;
  return { cajaId: venta.cajaId, turnoId: datos.turnoId, documentoId: venta.id, salidas };
}

/** El tope del servidor para «Quién recibió el dinero de vuelta»; el nombre de un cliente puede ser más largo. */
export const MAXIMO_DE_QUIEN_RECIBIO = 100;

/** Lo escrito sobre el dinero devuelto. `recibio` solo viaja cuando su campo se muestra (venta sin caja). */
export function devolucionEscrita(escrito: {
  sinCaja: boolean;
  referencia: string;
  recibio: string;
  partes: ParteDeDevolucion[];
}): DevolucionPedida {
  const { sinCaja, referencia, recibio, partes } = escrito;
  if (!sinCaja) return { referencia: referencia.trim() || null };
  return {
    referencia: null,
    ...(pideQuienRecibio(partes) && { recibio: recibio.trim() || null }),
    partes,
  };
}
