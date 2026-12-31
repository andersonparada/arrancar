import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aEntero } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import { precioSinIva, valorDeReparto } from '../../../dominio/precio-de-reparto.js';
import type { ProductoDeVersionDto, VersionDto } from '../../dto/receta.dto.js';
import type { MercadoDelLote, PrecioDeVenta } from '../../puertos/mercado-del-lote.js';
import type { ProductoDelLote, ProductoMedido } from './lote-preparado.js';

interface Precios {
  version: VersionDto;
  deVentas: ReadonlyMap<string, PrecioDeVenta>;
  iva: number;
  nombres: ReadonlyMap<string, string>;
}

/** El de Ventas, salvo que la receta diga «Usar siempre este precio»; si no lo hay, el de la receta. */
function escritoDe(deReceta: ProductoDeVersionDto | undefined, deVentas: PrecioDeVenta | undefined) {
  if (deVentas && !deReceta?.usarSiemprePrecio) {
    return { origen: 'ventas' as const, precio: deVentas.precio, conIva: deVentas.claseFiscal === 'gravada' };
  }
  if (!deReceta?.precioDeReferencia) return null;
  return { origen: 'receta' as const, precio: deReceta.precioDeReferencia, conIva: !deReceta.sinIva };
}

function conPrecio(producto: ProductoMedido, { version, deVentas, iva, nombres }: Precios): ProductoDelLote {
  const nombre = nombres.get(producto.articuloId) ?? 'un producto';
  const deReceta = version.productos.find((p) => p.articuloId === producto.articuloId);
  const escrito = escritoDe(deReceta, deVentas.get(producto.articuloId));
  if (!escrito) throw new LoteMalEscrito(`«${nombre}» no tiene precio: agréguelo a la receta con su precio.`);
  const bruto = aEntero(escrito.precio, 6);
  const precioUsado = escrito.conIva ? precioSinIva(bruto, iva) : bruto;
  const peso = Number(valorDeReparto(producto.cantidadBase, precioUsado));
  return { ...producto, nombre, precioUsado, origenDelPrecio: escrito.origen, valorDeReparto: peso };
}

export interface PedidoDePrecios {
  operador: Operador;
  version: VersionDto;
  fecha: string;
  productos: ProductoMedido[];
  nombres: ReadonlyMap<string, string>;
}

/** El precio y el peso de cada producto del lote. */
export async function valorarProductos(mercado: MercadoDelLote, pedido: PedidoDePrecios): Promise<ProductoDelLote[]> {
  const { operador, version, fecha, productos, nombres } = pedido;
  if (!productos.length) return [];
  const ids = productos.map((producto) => producto.articuloId);
  const precios = await mercado.preciosDeVentas(operador, ids);
  const datos = {
    ...{ version, nombres, iva: await mercado.ivaDentroDelPrecio(operador, fecha) },
    deVentas: new Map(precios.map((precio) => [precio.articuloId, precio])),
  };
  return productos.map((producto) => conPrecio(producto, datos));
}
