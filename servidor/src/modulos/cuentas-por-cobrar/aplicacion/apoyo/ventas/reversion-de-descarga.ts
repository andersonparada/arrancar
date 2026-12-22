import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisosDeLaMercaderia,
  devuelveAlKardex,
  type DestinoDeLaMercaderia,
} from '../../../dominio/descarga-de-venta.js';
import { FaltaSaberSiVolvio, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import type { LecturasDeInventarios, OrdenesDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { RepositorioDeVentas, VentaParaAnular } from '../../puertos/puertos-de-ventas.js';

export interface PedidoDeReversion {
  operador: Operador;
  venta: VentaParaAnular;
  mercaderia: DestinoDeLaMercaderia | null;
  motivo: string;
  hoy: string;
}

interface Dependencias {
  ordenes: OrdenesDeInventarios;
  inventarios: LecturasDeInventarios;
  ventas: RepositorioDeVentas;
}

/** Si la venta tiene mercadería (descargada o por descargar), hay que decir si volvió. */
export const tieneMercaderia = ({ descargas }: VentaParaAnular): boolean => descargas.hechas + descargas.pendientes > 0;

/** Lo que pasa con el kardex al anular una venta (§11.2): la anulación no lo revierte por omisión. */
export class ReversionDeDescarga {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @returns los avisos para quien anula.
   * @throws FaltaSaberSiVolvio si la venta tiene mercadería y no se dijo qué pasó con ella.
   * @throws UsuarioSinBodegaDeLaCaja si hay que devolverla y quien anula no ve la bodega.
   * @throws RequiereInventarios si hay que devolverla y el módulo está apagado.
   */
  async revertir(pedido: PedidoDeReversion): Promise<string[]> {
    const { venta, mercaderia } = pedido;
    if (!tieneMercaderia(venta)) return [];
    if (!mercaderia || (!mercaderia.volvio && !mercaderia.causa)) throw new FaltaSaberSiVolvio();
    const devolver = devuelveAlKardex(mercaderia);
    if (devolver && venta.descargas.hechas > 0) await this.devolverAlKardex(pedido);
    await this.dependencias.ventas.cerrarDescargas(venta.id, { revertirLoHecho: devolver });
    return avisosDeLaMercaderia(mercaderia, venta.descargas);
  }

  /** Anula la salida; con el mes ya cerrado, entra como devolución con fecha de hoy. */
  private async devolverAlKardex({ operador, venta, motivo, hoy }: PedidoDeReversion): Promise<void> {
    const { inventarios, ordenes } = this.dependencias;
    const salida = venta.documentoDeInventarioId ? await inventarios.salida(venta.documentoDeInventarioId) : null;
    if (!salida) throw new UsuarioSinBodegaDeLaCaja();
    if (await ordenes.anularSalida(operador, { ventaId: venta.id, motivo })) return;
    await ordenes.devolverSalida(operador, { ventaId: venta.id, fecha: hoy, motivo, renglones: salida.renglones });
  }
}
