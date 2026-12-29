import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisosDeLaMercaderia,
  destinoCompleto,
  devuelveAlKardex,
  type DestinoDeLaMercaderia,
  type MercaderiaDeAnulacion,
} from '../../../dominio/descarga-de-venta.js';
import { FaltaSaberSiVolvio, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import type { OrdenesDeReclasificacion } from '../../puertos/puertos-de-reclasificacion.js';
import { ReclasificacionDeMercaderia, type Reemplazo } from './reclasificacion-de-mercaderia.js';
import { salidasDeLaVenta, type SalidaDeLaVenta } from './salidas-de-la-venta.js';
import type { LecturasDeInventarios, OrdenesDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { RepositorioDeVentas, VentaParaAnular } from '../../puertos/puertos-de-ventas.js';

export interface PedidoDeReversion {
  operador: Operador;
  venta: VentaParaAnular;
  mercaderia: MercaderiaDeAnulacion | null;
  motivo: string;
  hoy: string;
  /** De la autorización consumida: en una merma, quien aprueba el faltante. */
  autorizadaPor: string;
}

export interface ResultadoDeReversion {
  avisos: string[];
  /** Solo la respuesta, para guardarla en la venta. */
  destino: DestinoDeLaMercaderia | null;
  /** La respuesta con su soporte, quién autorizó y los documentos que dejó: para la auditoría. */
  mercaderia: object | null;
}

interface Dependencias {
  reclasificacion: OrdenesDeReclasificacion;
  produccion: Pick<OrdenesDeProduccion, 'cerrar'>;
  ordenes: OrdenesDeInventarios;
  inventarios: LecturasDeInventarios;
  ventas: RepositorioDeVentas;
}

/** Si la venta tiene mercadería (descargada o por descargar), hay que decir si volvió. */
export const tieneMercaderia = ({ descargas }: VentaParaAnular): boolean => descargas.hechas + descargas.pendientes > 0;

/** La respuesta completa y, si hubo documento que la reemplazara, su soporte, quién autorizó y cuál quedó. */
function paraLaAuditoria(
  { mercaderia, autorizadaPor }: PedidoDeReversion,
  destino: DestinoDeLaMercaderia,
  reemplazo: Reemplazo | null,
): object {
  if (!reemplazo) return destino;
  const { soporteNumero = null, soporteArchivoId = null, soporte = null, entregadoA = null } = mercaderia!;
  const delSoporte = { soporteNumero, soporteArchivoId, soporte, entregadoA };
  return { ...destino, ...delSoporte, autorizadoPor: autorizadaPor, documentos: reemplazo.documentos };
}

/** Lo que pasa con el kardex al anular una venta (§11.2): la anulación no lo revierte por omisión. */
export class ReversionDeDescarga {
  private readonly reclasificador: ReclasificacionDeMercaderia;

  constructor(private readonly dependencias: Dependencias) {
    this.reclasificador = new ReclasificacionDeMercaderia(dependencias);
  }

  /**
   * Si volvió o nunca salió, la salida se quita; con merma o salida especial se reemplaza por su documento.
   * @returns los avisos para quien anula, la respuesta y lo que va a la auditoría (nulos sin mercadería).
   * @throws FaltaSaberSiVolvio si la venta tiene mercadería y no se dijo qué pasó con ella.
   * @throws UsuarioSinBodegaDeLaCaja si hay que tocar el kardex y quien anula no ve la bodega.
   * @throws RequiereInventarios si hay que tocar el kardex y el módulo está apagado.
   */
  async revertir(pedido: PedidoDeReversion): Promise<ResultadoDeReversion> {
    const { venta } = pedido;
    if (!tieneMercaderia(venta)) return { avisos: [], destino: null, mercaderia: null };
    const destino = destinoCompleto(pedido.mercaderia);
    if (!destino) throw new FaltaSaberSiVolvio();
    const reemplazo = venta.descargas.hechas > 0 ? await this.sacarDelKardex(pedido, destino) : null;
    await this.dependencias.ventas.cerrarDescargas(venta.id);
    await this.dependencias.produccion.cerrar(pedido.operador, venta.id);
    const avisos = [...(reemplazo?.avisos ?? []), ...avisosDeLaMercaderia(destino, venta.descargas)];
    return { avisos, destino, mercaderia: paraLaAuditoria(pedido, destino, reemplazo) };
  }

  private async sacarDelKardex(pedido: PedidoDeReversion, destino: DestinoDeLaMercaderia): Promise<Reemplazo | null> {
    if (devuelveAlKardex(destino)) {
      await this.devolverAlKardex(pedido);
      return null;
    }
    return this.reclasificador.reclasificar({ ...pedido, mercaderia: { ...pedido.mercaderia!, ...destino } });
  }

  private async devolverAlKardex(pedido: PedidoDeReversion): Promise<void> {
    for (const salida of salidasDeLaVenta(pedido.venta)) await this.devolverSalida(pedido, salida);
  }

  /**
   * Quita la salida de este mes; la de otro mes entra como devolución con fecha de hoy, esté cerrado o no el suyo: el
   * costo se revierte el mismo día que el ingreso. Con el mes cerrado, también entra como devolución.
   */
  private async devolverSalida(
    { operador, motivo, hoy }: PedidoDeReversion,
    { origenId, documentoId }: SalidaDeLaVenta,
  ): Promise<void> {
    const { inventarios, ordenes } = this.dependencias;
    const salida = documentoId ? await inventarios.salida(documentoId) : null;
    if (!salida) throw new UsuarioSinBodegaDeLaCaja();
    const esDeEsteMes = salida.fecha.slice(0, 7) === hoy.slice(0, 7);
    if (esDeEsteMes && (await ordenes.anularSalida(operador, { origenId, motivo }))) return;
    await ordenes.devolverSalida(operador, { origenId, fecha: hoy, motivo, renglones: salida.renglones });
  }
}
