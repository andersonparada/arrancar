import { and, eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_MERMAS } from '../../aplicacion/casos-uso/mermas/dependencias-de-mermas.js';
import type { ArchivosDeDictamen } from '../../aplicacion/puertos/margenes-de-merma.js';
import { margenesDeMerma } from './margenes-de-merma.tablas.js';

export class ArchivosDeDictamenDrizzle implements ArchivosDeDictamen {
  async reclamar(archivoId: string, usuarioId: string): Promise<void> {
    const [archivo] = await transaccionEnCurso()
      .select({ subidoPor: archivos.subidoPor })
      .from(archivos)
      .where(and(eq(archivos.id, archivoId), eq(archivos.recursoDueno, RECURSO_DE_MERMAS)));
    if (archivo?.subidoPor === usuarioId) return;
    const [usado] = await transaccionEnCurso()
      .select({ id: margenesDeMerma.id })
      .from(margenesDeMerma)
      .where(eq(margenesDeMerma.archivoId, archivoId))
      .limit(1);
    if (!usado) throw new RecursoNoEncontrado('El archivo del dictamen');
  }
}
