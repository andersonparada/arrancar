import { asc, eq, getTableColumns } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TipoDeLaborDto, SolicitudDeTipoDeLabor } from '../../aplicacion/dto/tipo-de-labor.dto.js';
import type { ConsultasTiposDeLabor } from '../../aplicacion/puertos/consultas-tipos-de-labor.js';
import { mapeadorDeTipoDeLabor } from './tipo-de-labor.mapeador.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';
import { rubros } from './rubros.tablas.js';

const rubro = alias(rubros, 'rubro');

// El enlace con Planilla no es parte del tipo de labor que se ve ni se exporta.
const { laborDePlanillaId: _enlace, ...propias } = getTableColumns(tiposDeLabor);
const columnas = { ...propias, rubroNombre: rubro.nombre };

export class ConsultasTiposDeLaborDrizzle implements ConsultasTiposDeLabor {
  async listar(): Promise<TipoDeLaborDto[]> {
    const filas = await this.consulta().orderBy(asc(tiposDeLabor.nombre));
    return filas.map(mapeadorDeTipoDeLabor.aDto);
  }

  async obtener(tipoDeLaborId: string): Promise<TipoDeLaborDto> {
    const [fila] = await this.consulta().where(eq(tiposDeLabor.id, tipoDeLaborId));
    if (!fila) throw new RecursoNoEncontrado('El tipo de labor');
    return mapeadorDeTipoDeLabor.aDto(fila);
  }

  /** Lo elegido debe existir y ser de la empresa: la seguridad por filas oculta lo ajeno. */
  async exigirReferencias(solicitud: SolicitudDeTipoDeLabor): Promise<void> {
    await exigirQueExista(rubros, solicitud.rubroId, 'El rubro');
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(tiposDeLabor).leftJoin(rubro, eq(tiposDeLabor.rubroId, rubro.id));
  }
}
