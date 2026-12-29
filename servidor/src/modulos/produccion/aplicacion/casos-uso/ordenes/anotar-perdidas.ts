import type { LineaDePerdidaDeProduccion } from '../../../../core/contratos/inventarios-perdidas.contratos.js';
import { deCantidad } from '../../../dominio/decimales.js';
import type { PermisosDePerdidas } from '../../dto/orden.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import type { Movimientos } from './mover-existencias.js';
import type { LotePreparado } from './preparar-lote.js';

interface LineaEnBodega {
  bodegaId: string;
  linea: LineaDePerdidaDeProduccion;
}

/** Los ingredientes perdidos salen de la bodega de insumos; el producto dañado, de la suya. */
function lineasDe({ consumos, solicitud, receta, version, tanda }: LotePreparado, loteId: string | null) {
  const lineas: LineaEnBodega[] = consumos
    .filter((consumo) => consumo.perdida > 0n)
    .map(({ articuloId, loteId: delInsumo, perdida, causa }) => ({
      bodegaId: solicitud.bodegaDeInsumosId,
      linea: { articuloId, loteId: delInsumo, cantidad: deCantidad(perdida), causa: causa! },
    }));
  if (tanda.danada > 0n) {
    const linea = { articuloId: receta.articuloId, loteId, unidadId: version.unidadId };
    lineas.push({
      bodegaId: solicitud.bodegaDeProductoId,
      linea: { ...linea, cantidad: deCantidad(tanda.danada), causa: tanda.causaDelDanado! },
    });
  }
  return lineas;
}

/** Un ajuste por bodega (uno solo si es la misma). */
export async function anotarPerdidas(
  { inventario }: DependenciasDeOrdenes,
  { operador, lote, numero }: Movimientos,
  { loteId, permisos }: { loteId: string | null; permisos: PermisosDePerdidas },
) {
  const lineas = lineasDe(lote, loteId);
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
