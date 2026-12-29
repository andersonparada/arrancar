import { and, asc, desc, eq, getTableColumns, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CambioDto,
  PresupuestoConRenglonesDto,
  PresupuestoDto,
  RenglonDto,
} from '../../aplicacion/dto/presupuesto.dto.js';
import type { ConsultasPresupuestos } from '../../aplicacion/puertos/consultas-presupuestos.js';
import { cambios } from './cambios.tablas.js';
import { montoVigente } from './montos-de-renglones.sql.js';
import { mapeadorDePresupuesto } from './presupuesto.mapeador.js';
import { presupuestos } from './presupuestos.tablas.js';
import { renglones } from './renglones.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnasDeRenglon = {
  id: renglones.id,
  rubroId: renglones.rubroId,
  rubroNombre: rubros.nombre,
  mide: rubros.mide,
  mes: renglones.mes,
  descripcion: renglones.descripcion,
  cantidad: renglones.cantidad,
  costoUnitario: renglones.costoUnitario,
  monto: renglones.montoOriginal,
  montoVigente,
  mesesParaPagar: renglones.mesesParaPagar,
};

function renglonesDonde(condicion: SQL | undefined): Promise<RenglonDto[]> {
  return transaccionEnCurso()
    .select(columnasDeRenglon)
    .from(renglones)
    .innerJoin(rubros, eq(rubros.id, renglones.rubroId))
    .where(condicion)
    .orderBy(asc(rubros.orden), asc(rubros.nombre), asc(renglones.mes), asc(renglones.creadoEn));
}

export class ConsultasPresupuestosDrizzle implements ConsultasPresupuestos {
  async listar(): Promise<PresupuestoDto[]> {
    const filas = await transaccionEnCurso()
      .select(getTableColumns(presupuestos))
      .from(presupuestos)
      .orderBy(desc(presupuestos.mesInicial), asc(presupuestos.nombre));
    return filas.map(mapeadorDePresupuesto.aDto);
  }

  async obtener(presupuestoId: string): Promise<PresupuestoConRenglonesDto> {
    const [fila] = await transaccionEnCurso().select().from(presupuestos).where(eq(presupuestos.id, presupuestoId));
    if (!fila) throw new RecursoNoEncontrado('El presupuesto');
    return { ...mapeadorDePresupuesto.aDto(fila), renglones: await this.renglones(presupuestoId) };
  }

  renglones(presupuestoId: string): Promise<RenglonDto[]> {
    return renglonesDonde(eq(renglones.presupuestoId, presupuestoId));
  }

  async renglon(presupuestoId: string, renglonId: string): Promise<RenglonDto | null> {
    const [leido] = await renglonesDonde(and(eq(renglones.id, renglonId), eq(renglones.presupuestoId, presupuestoId)));
    return leido ?? null;
  }

  async cambios(presupuestoId: string): Promise<CambioDto[]> {
    const filas = await transaccionEnCurso()
      .select(getTableColumns(cambios))
      .from(cambios)
      .innerJoin(renglones, eq(renglones.id, cambios.renglonId))
      .where(eq(renglones.presupuestoId, presupuestoId))
      .orderBy(asc(cambios.creadoEn), asc(cambios.monto));
    return filas.map(
      ({ empresaId, actualizadoEn, actualizadoPor, creadoEn, claveDeIdempotencia, hashDelContenido, ...fila }) => ({
        ...fila,
        creadoEn: creadoEn.toISOString(),
      }),
    );
  }
}
