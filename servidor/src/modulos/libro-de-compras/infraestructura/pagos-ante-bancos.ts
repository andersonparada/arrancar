import { and, eq, sql } from 'drizzle-orm';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { MovimientoPagaUnaFactura } from '../dominio/errores-de-pagos.js';
import { documentos } from './persistencia/documentos.tablas.js';
import { pagosDeDocumentos as pagos } from './persistencia/pagos-de-documentos.tablas.js';

const IMPIDE = ['anular', 'blanquear', 'corregir', 'eliminar', 'reclasificar'] as const;

/** Los ids van en un solo arreglo: un parámetro por movimiento no cabe en el protocolo pasados los 65,535. */
const ligados = (movimientoIds: readonly string[]) =>
  transaccionEnCurso()
    .select({
      movimientoId: sql<string>`${pagos.movimientoBancarioId}`,
      documentoId: documentos.id,
      serie: documentos.serie,
      numero: documentos.numero,
    })
    .from(pagos)
    .innerJoin(documentos, eq(documentos.id, pagos.documentoId))
    .where(
      and(
        sql`${pagos.movimientoBancarioId} = any(${sql.param([...movimientoIds])}::uuid[])`,
        eq(pagos.estado, 'vigente'),
      ),
    );

const numeroDe = ({ serie, numero }: { serie: string | null; numero: string }) =>
  [serie, numero].filter(Boolean).join('-');

/** Un movimiento que paga una factura no se anula ni se cambia sin quitarlo primero de ella. */
export function responderALosVecinosDeBancos(unidadDeTrabajo: UnidadDeTrabajo): void {
  mediador.responder('libro-de-compras', 'bancos.movimientos_ligados', async ({ movimientoIds }) => {
    const filas = await ligados(movimientoIds);
    return filas.map(({ movimientoId, documentoId, ...factura }) => ({
      movimientoId,
      impide: [...IMPIDE],
      liga: {
        modulo: 'libro-de-compras',
        clase: 'pagos' as const,
        situacion: 'vigente' as const,
        documentos: [{ id: documentoId, numero: numeroDe(factura) }],
      },
    }));
  });
  mediador.escuchar('libro-de-compras', 'bancos.movimiento_por_cambiar', async (aviso, operador) => {
    if (aviso.cambio === 'desmarcar') return;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const [fila] = await ligados([aviso.movimientoId]);
      if (fila) throw new MovimientoPagaUnaFactura(numeroDe(fila));
    });
  });
}
