import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  aprovechamientoDe,
  aprovechamientoSeAparta,
  exigirQueNoSalgaMas,
  type Pesos,
} from '../../../dominio/aprovechamiento.js';
import { aCantidad } from '../../../dominio/decimales.js';
import type { SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import type {
  FormaDelLote,
  LoMedido,
  ProductoDelLote,
  ProductoMedido,
  ProductoPedido,
  SolicitudCompleta,
} from './lote-preparado.js';
import { materiaPrimaDe, preparadaDe } from './materia-prima.js';
import { valorarProductos } from './precios-de-productos.js';
import { productosPedidos } from './productos-pedidos.js';
import type { RecetaDelLote } from './preparar-receta.js';

/** Los pesos del lote, solo si la materia prima y todo lo que salió se pesan. */
function pesosDe({ medidos, productos }: LoMedido, version: VersionDto): Pesos | null {
  const materia = materiaPrimaDe(version).articulos.map((a) => a.articuloId);
  const seMidio = materia.some((id) => medidos.conPeso.has(id));
  if (!seMidio || productos.some((producto) => producto.libras === null)) return null;
  const salida = productos.reduce((suma, producto) => suma + producto.libras!, 0n);
  return { entrada: medidos.pesoUsado, salida };
}

/** Lo que salió del primer producto principal de la receta, en su unidad. */
function delPrimerPrincipal(productos: readonly ProductoMedido[], version: VersionDto): bigint {
  const primero = version.productos.find((p) => p.clase === 'principal')?.articuloId;
  const salio = productos.find((p) => p.articuloId === primero);
  return salio ? salio.buena + salio.danada : 0n;
}

/** Una receta que da varios productos: una res en cortes, la leche en queso, crema y suero. */
export class LoteDeVarios implements FormaDelLote {
  constructor(
    private readonly dependencias: DependenciasDeOrdenes,
    private readonly lote: RecetaDelLote,
    private readonly solicitud: SolicitudDeOrden,
  ) {}

  pedidos(): ProductoPedido[] {
    return productosPedidos(this.solicitud, this.lote.version);
  }

  articulos(pedidos: readonly ProductoPedido[]): string[] {
    return pedidos.map((pedido) => pedido.articuloId);
  }

  async completar(operador: Operador): Promise<SolicitudCompleta> {
    const { solicitud, lote } = this;
    const datos = { solicitud, version: lote.version };
    return { ...solicitud, cantidadPreparada: await preparadaDe(this.dependencias.inventario, operador, datos) };
  }

  async valorar(operador: Operador, productos: ProductoMedido[]): Promise<ProductoDelLote[]> {
    const { mercado, consultas } = this.dependencias;
    const nombres = await consultas.nombresDeArticulos(productos.map((p) => p.articuloId));
    const datos = { operador, version: this.lote.version, fecha: this.solicitud.fecha, productos, nombres };
    return valorarProductos(mercado, datos);
  }

  /** @throws LoteMalEscrito si salió más peso del que entró. */
  seAparta(lo: LoMedido) {
    const { version } = this.lote;
    if (!lo.productos.length) return { rendimiento: false };
    const pesos = pesosDe(lo, version);
    if (pesos) exigirQueNoSalgaMas(pesos);
    if (version.rendimientoNormal === null) return { rendimiento: false };
    const aprovechamiento = aprovechamientoDe(
      {
        pesos,
        preparada: aCantidad(lo.solicitud.cantidadPreparada),
        delPrincipal: delPrimerPrincipal(lo.productos, version),
      },
      Number(version.rendimientoNormal),
    );
    const { puntosDeAprovechamiento: puntos, diferenciaQuePideExplicacion: porcentaje } = lo.politica;
    return { rendimiento: aprovechamientoSeAparta(aprovechamiento, { puntos, porcentaje }), aprovechamiento };
  }
}
