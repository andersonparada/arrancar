import type { FastifyPluginAsync } from 'fastify';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { documentos } from '../infraestructura/persistencia/documentos.tablas.js';
import { and, eq, inArray } from 'drizzle-orm';
import type { TipoDeDocumento } from '../dominio/tipos-de-documento.js';

/** Las familias que respaldan la entrega del ganado: facturas de venta (no notas, ni factura especial recibida, ni recibo). */
const FAMILIAS_DE_FACTURA_DE_VENTA: TipoDeDocumento[] = [
  'factura',
  'factura_cambiaria',
  'factura_pequeno_contribuyente',
  'factura_pequeno_contribuyente_electronico',
  'factura_contribuyente_agropecuario',
  'factura_primario_pecuario',
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Busca la factura de venta vigente con esa autorización FEL. */
async function buscarFacturaVigente(autorizacion: string) {
  const [fila] = await transaccionEnCurso()
    .select({
      documentoId: documentos.id,
      fechaEmision: documentos.fechaEmision,
      cliente: documentos.nombreReceptor,
      total: documentos.total,
      moneda: documentos.moneda,
    })
    .from(documentos)
    .where(
      and(
        eq(documentos.autorizacionFel, autorizacion),
        eq(documentos.estado, 'vigente'),
        inArray(documentos.tipo, FAMILIAS_DE_FACTURA_DE_VENTA),
      ),
    );
  return fila;
}

/**
 * Atiende por el mediador la orden de Ganadería: buscar un documento de venta vigente por su número de autorización
 * FEL para ligarlo a una venta de ganado. Solo lee; no tiene ruta HTTP ni pide permiso propio (lo exige la ruta de la
 * venta de ganado). Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeGanaderia(): FastifyPluginAsync {
  mediador.atender('libro-de-ventas', 'libro-de-ventas.buscar_autorizacion', async ({ autorizacion }) => {
    if (!UUID.test(autorizacion)) return null;
    const fila = await buscarFacturaVigente(autorizacion);
    if (!fila) return null;
    return {
      documentoId: fila.documentoId,
      fechaEmision: fila.fechaEmision,
      cliente: fila.cliente,
      totalCentavos: aCentavos(fila.total),
      moneda: fila.moneda,
    };
  });
  return async () => {};
}
