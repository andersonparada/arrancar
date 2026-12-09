import { and, asc, eq, getTableColumns, ne } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { GrupoDePagoDto } from '../../aplicacion/dto/grupo-de-pago.dto.js';
import type { ConsultasGruposDePago } from '../../aplicacion/puertos/consultas-grupos-de-pago.js';
import { condiciones } from './condiciones.tablas.js';
import { mapeadorDeGrupoDePago } from './grupo-de-pago.mapeador.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

const columnas = { ...getTableColumns(gruposDePago) };

export class ConsultasGruposDePagoDrizzle implements ConsultasGruposDePago {
  async listar(): Promise<GrupoDePagoDto[]> {
    const filas = await this.consulta().orderBy(asc(gruposDePago.codigo));
    return filas.map(mapeadorDeGrupoDePago.aDto);
  }

  async obtener(grupoDePagoId: string): Promise<GrupoDePagoDto> {
    const [fila] = await this.consulta().where(eq(gruposDePago.id, grupoDePagoId));
    if (!fila) throw new RecursoNoEncontrado('El grupo de pago');
    return mapeadorDeGrupoDePago.aDto(fila);
  }

  async hayCondicionesDeOtraLocalidad(grupoDePagoId: string, localidadId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: condiciones.id })
      .from(condiciones)
      .where(and(eq(condiciones.grupoDePagoId, grupoDePagoId), ne(condiciones.localidadId, localidadId)))
      .limit(1);
    return filas.length > 0;
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(gruposDePago);
  }
}
