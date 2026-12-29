import type {
  DocumentoDeReemplazo,
  HechoQueReclasifica,
} from '../../../../core/contratos/inventarios-ordenes.contratos.js';
import {
  reclasificacionDe,
  type MercaderiaDeAnulacion,
  type Reclasificacion,
} from '../../../dominio/descarga-de-venta.js';
import { FaltaElSoporte, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { OrdenesDeReclasificacion } from '../../puertos/puertos-de-reclasificacion.js';
import type { PedidoDeReversion } from './reversion-de-descarga.js';
import { salidasDeLaVenta } from './salidas-de-la-venta.js';

interface Dependencias {
  inventarios: LecturasDeInventarios;
  reclasificacion: OrdenesDeReclasificacion;
}

export interface Reemplazo {
  avisos: string[];
  documentos: DocumentoDeReemplazo[];
}

const limpio = (texto: string | null | undefined): string | null => texto?.trim() || null;

/** Lo que la orden dice del hecho: cada causa lleva su propio soporte; lo que no corresponde se ignora. */
function hechoDe(mercaderia: MercaderiaDeAnulacion, reclasificacion: Reclasificacion): HechoQueReclasifica {
  const { causa, causaConcreta, causasPorArticulo } = reclasificacion;
  if (causa === 'merma') {
    return {
      ...(causasPorArticulo && { causasPorArticulo }),
      tipo: 'merma',
      causa: causaConcreta as Extract<HechoQueReclasifica, { tipo: 'merma' }>['causa'],
      soporteNumero: limpio(mercaderia.soporteNumero),
      soporteArchivoId: mercaderia.soporteArchivoId ?? null,
    };
  }
  const soporte = limpio(mercaderia.soporte);
  if (!soporte) throw new FaltaElSoporte();
  return {
    tipo: 'salida_especial',
    causa: causaConcreta as Extract<HechoQueReclasifica, { tipo: 'salida_especial' }>['causa'],
    soporte,
    entregadoA: limpio(mercaderia.entregadoA),
  };
}

/** Dónde quedó y, si requiere factura, qué hacer. Sin citar la ley: la marca no es un artículo (CT-INV-bc). */
function avisoDelDocumento(documento: DocumentoDeReemplazo, requiereFactura: boolean): string {
  if (documento.clase === 'ajuste') {
    const marca = requiereFactura ? ', marcado «Requiere factura»' : '';
    return `Quedó en el ajuste ${documento.numeroDeAjuste} de Inventarios${marca}.`;
  }
  const donde = `la salida especial ${documento.numero} de Inventarios`;
  if (!requiereFactura) return `Quedó en ${donde}.`;
  // La base mínima evita una factura en Q0.00; el monto no se dice: quien anula puede no ver costos.
  return `Requiere factura, con base no menor que su costo. Emítala y anote su número en ${donde}.`;
}

/**
 * Cada salida por venta de una anulación por merma o salida especial se reemplaza en Inventarios, en la misma
 * transacción, por el documento que corresponde. El costo de ventas de una venta anulada no puede quedarse como venta.
 */
export class ReclasificacionDeMercaderia {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws UsuarioSinBodegaDeLaCaja si quien anula no ve la bodega de alguna salida.
   * @throws FaltaElSoporte en una salida especial sin soporte.
   * @throws RequiereInventarios y lo que Inventarios rechace (permiso, archivo, mes, bodega).
   */
  async reclasificar(
    pedido: PedidoDeReversion & { mercaderia: MercaderiaDeAnulacion; autorizadaPor: string },
  ): Promise<Reemplazo> {
    const { operador, venta, mercaderia, motivo, hoy, autorizadaPor } = pedido;
    const destino = reclasificacionDe(mercaderia)!;
    const hecho = hechoDe(mercaderia, destino);
    const { inventarios, reclasificacion } = this.dependencias;
    const salidas = salidasDeLaVenta(venta);
    for (const { documentoId } of salidas) {
      const visible = documentoId ? await inventarios.salida(documentoId) : null;
      if (!visible) throw new UsuarioSinBodegaDeLaCaja();
    }
    const resultado = await reclasificacion.reclasificar(operador, {
      origenes: salidas.map(({ origenId }) => origenId),
      fecha: hoy,
      motivo,
      referencia: `Venta ${venta.numeroImpreso ?? ''}`.trim(),
      autorizadoPor: autorizadaPor,
      hecho,
    });
    const propios = resultado.documentos.map((d) => avisoDelDocumento(d, resultado.requiereFactura));
    return { avisos: [...resultado.avisos, ...propios], documentos: resultado.documentos };
  }
}
