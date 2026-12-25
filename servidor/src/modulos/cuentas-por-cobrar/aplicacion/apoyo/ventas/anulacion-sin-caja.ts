import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ParteRevisada } from '../../../dominio/devolucion-de-venta-directa.js';
import type { SolicitudDeAnulacion } from '../../dto/venta.dto.js';
import type { AnulacionDirectaDeVenta } from '../../puertos/puertos-de-anulacion-directa.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import {
  prepararAnulacionDirecta,
  type AnulacionDirectaRevisada,
  type PiezasDeAnulacionDirecta,
} from './anulacion-directa.js';
import type { DependenciasDeAnularVenta } from './dependencias-de-ventas.js';

export const piezasDeAnulacionDirecta = (d: DependenciasDeAnularVenta): PiezasDeAnulacionDirecta => ({
  ventas: d.ventas,
  anulacionDirecta: d.anulacionDirecta,
  entorno: d.cartera.entorno,
  reloj: d.reloj,
});

export interface AnulacionSinCaja extends AnulacionDirectaRevisada {
  /** El recibo directo de cada pago que lo tiene. */
  regresos: Map<string, ParteRevisada>;
}

/** De la venta sin caja: revisa con qué se regresó el dinero; en las demás cajas, `null`. */
export async function revisarSinCaja(
  dependencias: DependenciasDeAnularVenta,
  operador: Operador,
  { venta, solicitud, motivo }: { venta: VentaParaAnular; solicitud: SolicitudDeAnulacion; motivo: string },
): Promise<AnulacionSinCaja | null> {
  if (venta.claseDeCaja !== 'directa') return null;
  const revisada = await prepararAnulacionDirecta(piezasDeAnulacionDirecta(dependencias), operador, {
    ...{ venta, motivo, devolucion: solicitud.devolucion, causa: solicitud.causa },
    mercaderia: solicitud.mercaderia ?? null,
  });
  const regresos = await dependencias.anulacionDirecta.recibosDeLosPagos(venta.id, revisada.devolucion.partes);
  return { ...revisada, regresos };
}

/** Lo que la auditoría guarda además de la venta: las partes, quién recibió y quién autorizó. */
export function rastroDeLaDevolucion(
  sinCaja: AnulacionSinCaja | null,
  { operador, autorizadorId }: { operador: Operador; autorizadorId: string },
) {
  if (!sinCaja) return {};
  return {
    devolucion: sinCaja.devolucion,
    autorizadaPor: autorizadorId,
    autoaprobada: autorizadorId === operador.usuarioId,
  };
}

export const anotarRegresos = (anulacionDirecta: AnulacionDirectaDeVenta, sinCaja: AnulacionSinCaja | null) =>
  sinCaja ? anulacionDirecta.anotarEnRecibos(sinCaja.regresos) : Promise.resolve();
