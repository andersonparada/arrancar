import { createHash } from 'node:crypto';
import type { MercaderiaDeAnulacion } from '../../../dominio/descarga-de-venta.js';
import type { DevolucionRevisada } from '../../../dominio/devolucion-de-venta-directa.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';

export interface LoQueSeHuella {
  accion: string;
  venta: Pick<VentaParaAnular, 'id' | 'cajaId' | 'total'>;
  devolucion: DevolucionRevisada;
  motivo: string;
  mercaderia: MercaderiaDeAnulacion | null;
  delPasado: boolean;
  /** La de una venta con factura. */
  causa?: string | null | undefined;
}

const mercaderiaCanonica = (m: MercaderiaDeAnulacion | null) =>
  m && [
    m.volvio,
    m.causa,
    m.causaConcreta,
    m.soporteNumero ?? null,
    m.soporteArchivoId ?? null,
    m.soporte ?? null,
    m.entregadoA ?? null,
  ];

/** La huella que liga la autorización a la anulación de una venta sin caja: la calcula solo el servidor. */
export function huellaDeAnulacionDirecta(datos: LoQueSeHuella): string {
  const { accion, venta, devolucion, motivo, mercaderia, delPasado, causa } = datos;
  const partes = [...devolucion.partes]
    .sort((a, b) => a.pagoId.localeCompare(b.pagoId))
    .map((p) => [p.pagoId, p.montoCentavos, p.devueltoCon, p.referencia]);
  const canonica = [1, accion, venta.cajaId, venta.id, venta.total, partes, devolucion.recibio, motivo.trim()];
  return createHash('sha256')
    .update(JSON.stringify([...canonica, mercaderiaCanonica(mercaderia), delPasado, ...(causa ? [causa] : [])]))
    .digest('hex');
}
