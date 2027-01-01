import type { LineaDePerdidaDeProduccion } from '../../../../core/contratos/inventarios-perdidas.contratos.js';
import { deCantidad } from '../../../dominio/decimales.js';
import type { PermisosDePerdidas } from '../../dto/orden.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import type { LotePreparado } from './lote-preparado.js';
import type { Entrada, Movimientos } from './mover-existencias.js';

interface LineaEnBodega {
  bodegaId: string;
  linea: LineaDePerdidaDeProduccion;
}

/** Los ingredientes perdidos salen de la bodega de insumos; lo dañado de cada producto, de la suya. */
function lineasDe({ consumos, solicitud, productos }: LotePreparado, entrada: Entrada | null): LineaEnBodega[] {
  const deInsumos = consumos
    .filter((consumo) => consumo.perdida > 0n)
    .map(({ articuloId, loteId, perdida, causa }) => ({
      bodegaId: solicitud.bodegaDeInsumosId,
      linea: { articuloId, loteId, cantidad: deCantidad(perdida), causa: causa! },
    }));
  const deProductos = productos.flatMap(({ articuloId, unidadId, danada, causa }, i) => {
    if (danada === 0n) return [];
    const linea = { articuloId, unidadId, loteId: entrada!.lineas[i]!.loteId };
    return [
      { bodegaId: solicitud.bodegaDeProductoId, linea: { ...linea, cantidad: deCantidad(danada), causa: causa! } },
    ];
  });
  return [...deInsumos, ...deProductos];
}

/** Un ajuste por bodega (uno solo si es la misma). */
export async function anotarPerdidas(
  { inventario }: DependenciasDeOrdenes,
  { operador, lote, numero }: Movimientos,
  { entrada, permisos }: { entrada: Entrada | null; permisos: PermisosDePerdidas },
) {
  const lineas = lineasDe(lote, entrada);
  const hechas = [];
  for (const bodegaId of new Set(lineas.map((linea) => linea.bodegaId))) {
    hechas.push(
      await inventario.anotarPerdida(operador, {
        ...{ bodegaId, fecha: lote.solicitud.fecha, puedeAprobar: permisos.puedeAprobar },
        lineas: lineas.filter((linea) => linea.bodegaId === bodegaId).map(({ linea }) => linea),
        observaciones: `Lote de producción n.º ${numero}`,
      }),
    );
  }
  return hechas;
}
