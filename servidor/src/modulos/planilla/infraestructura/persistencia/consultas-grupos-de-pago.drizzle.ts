import { asc, eq, getTableColumns, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { GrupoDePagoDto } from '../../aplicacion/dto/grupo-de-pago.dto.js';
import type { ConsultasGruposDePago } from '../../aplicacion/puertos/consultas-grupos-de-pago.js';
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
    const resultado = await transaccionEnCurso().execute<{ respuesta: boolean }>(
      sql`select planilla.grupo_con_condiciones_de_otra_localidad(${grupoDePagoId}::uuid, ${localidadId}::uuid) as respuesta`,
    );
    return resultado.rows[0]?.respuesta ?? false;
  }

  async semanaYaUsada(grupoDePagoId: string): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute<{ respuesta: boolean }>(
      sql`select planilla.grupo_con_semana_ya_usada(${grupoDePagoId}::uuid) as respuesta`,
    );
    return resultado.rows[0]?.respuesta ?? false;
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(gruposDePago);
  }
}
