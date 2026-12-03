import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MedioDePagoDto } from '../../aplicacion/dto/medio-de-pago.dto.js';
import type { ConsultasMediosDePago } from '../../aplicacion/puertos/consultas-medios-de-pago.js';
import { mapeadorDeMedioDePago } from './medio-de-pago.mapeador.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';

const columnas = { ...getTableColumns(mediosDePago) };

export class ConsultasMediosDePagoDrizzle implements ConsultasMediosDePago {
  async listar(): Promise<MedioDePagoDto[]> {
    const filas = await this.consulta().orderBy(asc(mediosDePago.nombre));
    return filas.map(mapeadorDeMedioDePago.aDto);
  }

  async obtener(medioDePagoId: string): Promise<MedioDePagoDto> {
    const [fila] = await this.consulta().where(eq(mediosDePago.id, medioDePagoId));
    if (!fila) throw new RecursoNoEncontrado('El medio de pago');
    return mapeadorDeMedioDePago.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(mediosDePago);
  }
}
