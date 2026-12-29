import type { RespuestaDeOrdenDeInventarios } from '../../../core/contratos/inventarios.contratos.js';
import type { ArticuloParaMovimiento } from '../puertos/catalogos-del-kardex.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import type { DocumentoGuardado } from '../puertos/repositorio-de-documentos.js';

const centavos = (valor: bigint): number => Number(valor < 0n ? -valor : valor);

/**
 * Lo que una orden de venta responde: el costo del documento y el de cada renglón, en el orden en que se registraron
 * (el de la solicitud). Son los costos ya recalculados: los que dejó el método con todo el kardex.
 */
export function respuestaDeOrden(
  documento: DocumentoGuardado,
  movimientos: readonly MovimientoDelKardex[],
  articulos?: ReadonlyMap<string, ArticuloParaMovimiento>,
): RespuestaDeOrdenDeInventarios {
  const enOrden = [...movimientos].sort((a, b) => a.secuencia - b.secuencia);
  return {
    documentoId: documento.id,
    numero: documento.numero,
    costoCentavos: enOrden.reduce((suma, m) => suma + centavos(m.costoTotal), 0),
    porLinea: enOrden.map((m) => ({
      articuloId: m.articuloId,
      movimientoId: m.id,
      costoCentavos: centavos(m.costoTotal),
      tipoDeInventario: m.tipoDeInventario ?? articulos?.get(m.articuloId)?.tipoDeInventario,
    })),
  };
}
