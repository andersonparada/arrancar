import { and, eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_SOPORTES_DE_AJUSTE } from '../../../core/contratos/inventarios-ordenes.contratos.js';
import type { SoportesPorReclamar } from '../../aplicacion/puertos/soportes-por-reclamar.js';
import { SoporteNoValido } from '../../dominio/errores-de-reclasificacion.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

/** Bloquea el archivo (con RLS de la empresa): dos órdenes a la vez no pueden reclamar el mismo. */
export class SoportesPorReclamarDrizzle implements SoportesPorReclamar {
  async exigirNuevo(archivoId: string): Promise<void> {
    const bd = transaccionEnCurso();
    const condicion = and(
      eq(archivos.id, archivoId),
      eq(archivos.clase, 'documento'),
      eq(archivos.recursoDueno, RECURSO_DE_SOPORTES_DE_AJUSTE),
    );
    const [fila] = await bd.select({ id: archivos.id }).from(archivos).where(condicion).for('update');
    if (!fila) throw new SoporteNoValido();
    const [usado] = await bd
      .select({ id: lineasDeAjuste.id })
      .from(lineasDeAjuste)
      .where(eq(lineasDeAjuste.soporteArchivoId, archivoId))
      .limit(1);
    if (usado) throw new SoporteNoValido();
  }
}
