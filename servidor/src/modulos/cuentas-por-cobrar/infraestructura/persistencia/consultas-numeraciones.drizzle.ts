import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeracionRegistradaDto } from '../../aplicacion/dto/numeracion.dto.js';
import type { ConsultasNumeraciones } from '../../aplicacion/puertos/puertos-de-numeraciones.js';
import { cajas } from './cajas.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { mapeadorDeNumeracion } from './numeracion-de-control.mapeador.js';
import { numeracionesDeControl as numeraciones } from './numeraciones-de-control.tablas.js';

/** El nombre de una caja que el usuario no ve sale `null`: la seguridad por caja ya lo oculta. */
export class ConsultasNumeracionesDrizzle implements ConsultasNumeraciones {
  async listar(): Promise<NumeracionRegistradaDto[]> {
    const filas = await this.consulta().orderBy(asc(numeraciones.nombre));
    return filas.map((fila) => mapeadorDeNumeracion.aDto(fila));
  }

  async obtener(numeracionId: string): Promise<NumeracionRegistradaDto> {
    const [fila] = await this.consulta().where(eq(numeraciones.id, numeracionId));
    if (!fila) throw new RecursoNoEncontrado('La numeración de control');
    return mapeadorDeNumeracion.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso()
      .select({ ...getTableColumns(numeraciones), formaNombre: formasDeVenta.nombre, cajaNombre: cajas.nombre })
      .from(numeraciones)
      .leftJoin(formasDeVenta, eq(formasDeVenta.id, numeraciones.formaId))
      .leftJoin(cajas, eq(cajas.id, numeraciones.cajaId));
  }
}
