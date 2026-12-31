import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { rendimientoSeAparta } from '../../../dominio/consumos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import { revisarTanda, salieron, type SalidaDeLaTanda } from '../../../dominio/orden.js';
import type { SolicitudDeOrden } from '../../dto/orden.dto.js';
import type {
  FormaDelLote,
  LoMedido,
  ProductoDelLote,
  ProductoMedido,
  ProductoPedido,
  SolicitudCompleta,
} from './lote-preparado.js';
import type { RecetaDelLote } from './preparar-receta.js';

function tandaDe(solicitud: SolicitudDeOrden): SalidaDeLaTanda {
  const { cantidadPreparada, cantidadProducida, cantidadDanada, causaDelDanado } = solicitud;
  if (cantidadPreparada === null || cantidadProducida === null) {
    throw new LoteMalEscrito('Diga cuántos preparó y cuántos salieron.');
  }
  return {
    preparada: aCantidad(cantidadPreparada),
    producida: aCantidad(cantidadProducida),
    danada: aCantidad(cantidadDanada),
    causaDelDanado,
  };
}

/** La receta de siempre: un artículo, y lo que salió se escribe de una vez. */
export class LoteDeUnProducto implements FormaDelLote {
  private readonly tanda: SalidaDeLaTanda;

  constructor(
    private readonly lote: RecetaDelLote & { articuloId: string },
    private readonly solicitud: SolicitudDeOrden,
  ) {
    if (solicitud.productos?.length) throw new LoteMalEscrito('Esta receta da un solo producto.');
    this.tanda = tandaDe(solicitud);
  }

  pedidos(): ProductoPedido[] {
    revisarTanda(this.tanda);
    if (salieron(this.tanda) === 0n) return [];
    const { articuloId, version } = this.lote;
    const { producida: buena, danada, causaDelDanado: causa } = this.tanda;
    const { venceEl } = this.solicitud;
    const salio = { articuloId, unidadId: version.unidadId, clase: 'principal' as const };
    return [{ ...salio, buena, danada, causa, venceEl, diasDeVida: version.diasDeVida }];
  }

  /** Con «Se perdió todo» no sale nada: el producto de la receta igual se bloquea. */
  articulos(): string[] {
    return [this.lote.articuloId];
  }

  completar(): Promise<SolicitudCompleta> {
    return Promise.resolve(this.solicitud as SolicitudCompleta);
  }

  valorar(_operador: Operador, productos: ProductoMedido[]): Promise<ProductoDelLote[]> {
    const sinPrecio = { nombre: '', precioUsado: null, origenDelPrecio: null, valorDeReparto: null };
    return Promise.resolve(productos.map((producto) => ({ ...producto, ...sinPrecio })));
  }

  seAparta({ politica }: LoMedido) {
    const salio = salieron(this.tanda);
    const rendimiento =
      salio > 0n && rendimientoSeAparta(salio, this.tanda.preparada, politica.diferenciaQuePideExplicacion);
    return { rendimiento };
  }
}
