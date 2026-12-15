import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CargosVigentesDelMes } from '../../aplicacion/puertos/reapertura-de-activos-fijos.js';
import { bloquearCargosDelMes } from './candado-de-cargos-del-mes.js';
import type { CargoVigenteDelMes } from '../../dominio/reglas-de-reapertura.js';

type Fila = {
  cargo_id: string;
  activo_codigo: string;
  activo_descripcion: string;
  localidad_id: string;
  localidad_nombre: string;
  ciclo_id: string | null;
  ciclo_codigo: string | null;
  ciclo_estado: string | null;
  ciclo_fecha_de_cierre: string | null;
  monto: string;
  reparto_mes: string | null;
};

/** Lee los cargos con `cultivos.cargos_vigentes_del_mes` (`security definer`, acotada a la empresa de la transacción). */
export class CargosVigentesDelMesDrizzle implements CargosVigentesDelMes {
  async bloquearMes(mes: string): Promise<void> {
    await bloquearCargosDelMes({ mes, modo: 'exclusivo' });
  }

  async delMes(mes: string): Promise<CargoVigenteDelMes[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select cargo_id, activo_codigo, activo_descripcion, localidad_id, localidad_nombre, ciclo_id, ciclo_codigo,
                 ciclo_estado, ciclo_fecha_de_cierre::text as ciclo_fecha_de_cierre, monto::text as monto,
                 reparto_mes::text as reparto_mes
            from cultivos.cargos_vigentes_del_mes(${mes}::date)`,
    );
    return rows.map((fila) => ({
      cargoId: fila.cargo_id,
      activoCodigo: fila.activo_codigo,
      activoDescripcion: fila.activo_descripcion,
      localidadId: fila.localidad_id,
      localidadNombre: fila.localidad_nombre,
      cicloId: fila.ciclo_id,
      cicloCodigo: fila.ciclo_codigo,
      cicloEstado: fila.ciclo_estado,
      cicloFechaDeCierre: fila.ciclo_fecha_de_cierre,
      montoCentavos: aCentavos(fila.monto),
      repartoMes: fila.reparto_mes,
    }));
  }
}
