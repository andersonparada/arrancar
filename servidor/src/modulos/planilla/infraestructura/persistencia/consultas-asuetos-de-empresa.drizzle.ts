import { asc, eq, getTableColumns, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { AsuetoDeEmpresaDto } from '../../aplicacion/dto/asueto-de-empresa.dto.js';
import type { ConsultasAsuetosDeEmpresa } from '../../aplicacion/puertos/consultas-asuetos-de-empresa.js';
import { mapeadorDeAsuetoDeEmpresa } from './asueto-de-empresa.mapeador.js';
import { asuetosDeEmpresa } from './asuetos-de-empresa.tablas.js';

const columnas = { ...getTableColumns(asuetosDeEmpresa), localidadNombre: localidades.nombre };

export class ConsultasAsuetosDeEmpresaDrizzle implements ConsultasAsuetosDeEmpresa {
  async listar(): Promise<AsuetoDeEmpresaDto[]> {
    const filas = await this.consulta().orderBy(
      sql`${localidades.nombre} asc nulls first`,
      asc(asuetosDeEmpresa.nombre),
    );
    return filas.map(mapeadorDeAsuetoDeEmpresa.aDto);
  }

  async obtener(asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto> {
    const [fila] = await this.consulta().where(eq(asuetosDeEmpresa.id, asuetoDeEmpresaId));
    if (!fila) throw new RecursoNoEncontrado('El asueto de la empresa');
    return mapeadorDeAsuetoDeEmpresa.aDto(fila);
  }

  async localidadEstaActiva(localidadId: string): Promise<boolean> {
    await exigirQueExista(localidades, localidadId, 'La localidad');
    const [fila] = await transaccionEnCurso()
      .select({ activo: localidades.activo })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    return fila?.activo ?? false;
  }

  async tieneMasDeUnAnio(asuetoDeEmpresaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ antiguo: sql<boolean>`${asuetosDeEmpresa.creadoEn} < now() - interval '1 year'` })
      .from(asuetosDeEmpresa)
      .where(eq(asuetosDeEmpresa.id, asuetoDeEmpresaId));
    return fila?.antiguo ?? false;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(asuetosDeEmpresa)
      .leftJoin(localidades, eq(asuetosDeEmpresa.localidadId, localidades.id));
  }
}
