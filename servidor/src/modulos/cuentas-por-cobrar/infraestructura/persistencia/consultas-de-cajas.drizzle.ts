import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import type { CajaDto, SolicitudDeCaja } from '../../aplicacion/dto/caja.dto.js';
import type { ConsultasDeCajas } from '../../aplicacion/puertos/puertos-de-cajas.js';
import { mapeadorDeCaja } from './caja.mapeador.js';
import { cajas } from './cajas.tablas.js';

const columnas = { ...getTableColumns(cajas), localidadNombre: localidades.nombre, bodegaNombre: bodegas.nombre };

export class ConsultasDeCajasDrizzle implements ConsultasDeCajas {
  async listar(): Promise<CajaDto[]> {
    const filas = await this.consulta().orderBy(asc(cajas.nombre));
    return filas.map(mapeadorDeCaja.aDto);
  }

  async obtener(cajaId: string): Promise<CajaDto> {
    const [fila] = await this.consulta().where(eq(cajas.id, cajaId));
    if (!fila) throw new RecursoNoEncontrado('La caja');
    return mapeadorDeCaja.aDto(fila);
  }

  /** La seguridad por filas oculta lo ajeno: no se puede apuntar a una localidad o bodega que el operador no ve. */
  async exigirReferencias({ localidadId, bodegaId }: Pick<SolicitudDeCaja, 'localidadId' | 'bodegaId'>): Promise<void> {
    await exigirQueExista(localidades, localidadId, 'La localidad');
    await exigirQueExista(bodegas, bodegaId, 'La bodega');
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(cajas)
      .leftJoin(localidades, eq(cajas.localidadId, localidades.id))
      .leftJoin(bodegas, eq(cajas.bodegaId, bodegas.id));
  }
}
