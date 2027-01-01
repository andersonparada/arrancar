/** Qué rubros quedan pasados con lo de una orden. Solo los que se comparan. */
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaPorComprobar } from '../../../core/contratos/presupuestos-pedido.contratos.js';
import { armarContraReal } from './armar-reporte.js';
import type { DatosDelReporte } from './entrada.js';
import { Reparto } from './reparto.js';

export interface OrdenPorComprobar {
  lineas: ReadonlyArray<LineaPorComprobar & { cuentaId: string | null }>;
  /** Si ya va restada como pedido. */
  yaContadas: boolean;
}

export interface RubroPasado {
  rubro: string;
  porCentavos: number;
}

/** Lo de la orden que cae en cada rubro. */
function porRubro(datos: DatosDelReporte, { lineas }: OrdenPorComprobar): Map<string, number> {
  const reparto = new Reparto(datos);
  const montos = new Map<string, number>();
  for (const linea of lineas) {
    const pedido = { ...linea, centavos: linea.sinIvaCentavos, mes: '', sinMarcas: linea.medida === 'gasto' };
    for (const medida of reparto.medidasDelPedido(pedido)) {
      const rubro = reparto.rubroDelPedido(pedido, medida);
      if (rubro) montos.set(rubro.id, (montos.get(rubro.id) ?? 0) + linea.sinIvaCentavos);
    }
  }
  return montos;
}

export function rubrosPasados(datos: DatosDelReporte, orden: OrdenPorComprobar): RubroPasado[] {
  const montos = porRubro(datos, orden);
  const filas = armarContraReal(datos).secciones.flatMap((seccion) => seccion.rubros);
  return filas.flatMap(({ rubroId, nombre, disponible }) => {
    const deLaOrden = montos.get(rubroId);
    if (deLaOrden === undefined || disponible === null) return [];
    const queda = aCentavos(disponible) - (orden.yaContadas ? 0 : deLaOrden);
    return queda < 0 ? [{ rubro: nombre, porCentavos: -queda }] : [];
  });
}
