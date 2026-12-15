import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FiestaLocalDto } from '../../aplicacion/dto/fiesta-local.dto.js';
import type { ConsultasFiestasLocales } from '../../aplicacion/puertos/consultas-fiestas-locales.js';
import { mapeadorDeFiestaLocal } from './fiesta-local.mapeador.js';
import { fiestasLocales } from './fiestas-locales.tablas.js';

const columnas = { ...getTableColumns(fiestasLocales), localidadNombre: localidades.nombre };

export class ConsultasFiestasLocalesDrizzle implements ConsultasFiestasLocales {
  async listar(): Promise<FiestaLocalDto[]> {
    const filas = await this.consulta().orderBy(asc(localidades.nombre), asc(fiestasLocales.nombre));
    return filas.map(mapeadorDeFiestaLocal.aDto);
  }

  async obtener(fiestaLocalId: string): Promise<FiestaLocalDto> {
    const [fila] = await this.consulta().where(eq(fiestasLocales.id, fiestaLocalId));
    if (!fila) throw new RecursoNoEncontrado('La fiesta local');
    return mapeadorDeFiestaLocal.aDto(fila);
  }

  async localidadEstaActiva(localidadId: string): Promise<boolean> {
    await exigirQueExista(localidades, localidadId, 'La localidad');
    const [fila] = await transaccionEnCurso()
      .select({ activo: localidades.activo })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    return fila?.activo ?? false;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(fiestasLocales)
      .innerJoin(localidades, eq(fiestasLocales.localidadId, localidades.id));
  }
}
