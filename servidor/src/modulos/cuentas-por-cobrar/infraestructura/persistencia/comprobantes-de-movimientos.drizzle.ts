import { and, eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_MOVIMIENTOS } from '../../aplicacion/casos-uso/movimientos/dependencias-de-movimientos.js';
import type { ComprobantesDeMovimientos } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import { ComprobanteNoValido } from '../../dominio/errores-de-movimientos.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

/** Bloquea el archivo (con RLS de la empresa): dos registros a la vez no pueden reclamar el mismo comprobante. */
export class ComprobantesDeMovimientosDrizzle implements ComprobantesDeMovimientos {
  async exigirNuevo(archivoId: string | null): Promise<void> {
    if (archivoId === null) return;
    const bd = transaccionEnCurso();
    const condicion = and(
      eq(archivos.id, archivoId),
      eq(archivos.clase, 'documento'),
      eq(archivos.recursoDueno, RECURSO_DE_MOVIMIENTOS),
    );
    const [fila] = await bd.select({ id: archivos.id }).from(archivos).where(condicion).for('update');
    if (!fila) throw new ComprobanteNoValido();
    const [usado] = await bd
      .select({ id: movimientosDeCaja.id })
      .from(movimientosDeCaja)
      .where(eq(movimientosDeCaja.fotoArchivoId, archivoId))
      .limit(1);
    if (usado) throw new ComprobanteNoValido();
  }
}
