import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeLaCarga } from '../../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { SumasDelCliente } from '../../dominio/saldos-iniciales/revision-de-cierre.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { saldoSql } from './saldos.sql.js';

/** Los saldos iniciales como se cargaron, sin descontar lo cobrado después. */
const CARGADOS = sql`
  select cliente_id, 1 as documentos,
    case clase when 'cargo' then saldo_al_inicio else 0 end as cargos,
    case clase when 'abono' then saldo_al_inicio else 0 end as a_favor,
    fecha_emision as fecha
  from cuentas_por_cobrar.documentos where origen = 'saldo_inicial' and estado = 'vigente'
  union all
  select cliente_id, 0, 0, monto, fecha
  from cuentas_por_cobrar.cobros where forma = 'saldo_inicial' and estado = 'vigente'`;

async function filas<Fila extends Record<string, unknown>>(consulta: ReturnType<typeof sql>): Promise<Fila[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(consulta);
  return rows as Fila[];
}

/** Lo que la revisión del cierre de la carga y el cambio de la fecha de inicio leen (RLS por empresa). */
export class ConsultasDeLaCargaDrizzle implements ConsultasDeLaCarga {
  async sumasPorCliente(): Promise<SumasDelCliente[]> {
    const sumas = await filas<{ documentos: number; cargos: string; a_favor: string }>(
      sql`select sum(documentos)::int as documentos, sum(cargos)::text as cargos, sum(a_favor)::text as a_favor
          from (${CARGADOS}) s group by cliente_id`,
    );
    return sumas.map(({ documentos: cantidad, cargos, a_favor: aFavor }) => ({
      documentos: cantidad,
      cargosCentavos: aCentavos(cargos),
      aFavorCentavos: aCentavos(aFavor),
    }));
  }

  async vencidosAntesDe(fecha: string): Promise<{ cantidad: number; montoCentavos: number }> {
    const saldo = saldoSql();
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: sql<number>`count(*)::int`, monto: sql<string>`coalesce(sum(${saldo}), 0)::text` })
      .from(documentos)
      .where(
        sql`${documentos.origen} = 'saldo_inicial' and ${documentos.estado} = 'vigente' and ${documentos.clase} = 'cargo'
            and ${documentos.vencimiento} < ${fecha}::date and ${saldo} > 0`,
      );
    return { cantidad: fila?.cantidad ?? 0, montoCentavos: aCentavos(fila?.monto ?? '0') };
  }

  async turnosAbiertos(): Promise<number> {
    const [fila] = await filas<{ total: number }>(
      sql`select count(*)::int as total from cuentas_por_cobrar.turnos where estado = 'abierto'`,
    );
    return fila?.total ?? 0;
  }

  async saldosDesde(fecha: string): Promise<number> {
    const [fila] = await filas<{ total: number }>(
      sql`select count(*)::int as total from (${CARGADOS}) s where s.fecha >= ${fecha}::date`,
    );
    return fila?.total ?? 0;
  }
}
