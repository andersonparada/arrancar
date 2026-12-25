import { sql } from 'drizzle-orm';
import { bd } from '../../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../../core/compartido/infraestructura/ejecutor-actual.js';
import type { JornalesAnotados } from '../../dominio/inicio-de-jornales.js';

/**
 * Desde qué fecha cada empresa toma los jornales de Planilla: las que tienen «De Planilla» y además la fecha.
 * `core.configuraciones` no tiene RLS: quien llama limita por la cuenta o por la empresa de la transacción.
 */
const inicios = sql`select d.valor #>> '{}' as desde from core.configuraciones o
  join core.configuraciones d on d.empresa_id = o.empresa_id and d.nivel = 'empresa'
    and d.clave = 'cultivos.jornales.origen_desde' and d.valor #>> '{}' is not null
  where o.nivel = 'empresa' and o.clave = 'cultivos.jornales.origen' and o.valor #>> '{}' = 'planilla'`;

export async function iniciosDeJornalesDeLaCuenta(cuentaId: string): Promise<string[]> {
  const { rows } = await ejecutorActual(bd).execute<{ desde: string }>(
    sql`${inicios} and o.cuenta_id = ${cuentaId}::uuid order by 1`,
  );
  return rows.map((fila) => fila.desde);
}

/** La fecha guardada en la empresa de la transacción, rija o no. */
export async function inicioDeJornalesDeLaEmpresa(): Promise<string | null> {
  const { rows } = await ejecutorActual(bd).execute<{ desde: string | null }>(
    sql`select valor #>> '{}' as desde from core.configuraciones
      where nivel = 'empresa' and clave = 'cultivos.jornales.origen_desde'
        and empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid`,
  );
  return rows[0]?.desde ?? null;
}

/** Último día de una planilla aprobada sin mano de obra en las siembras, también de las fincas que no se ven. */
export async function ultimoDiaAprobadoSinCosto(): Promise<string | null> {
  const { rows } = await ejecutorActual(bd).execute<{ hasta: string | null }>(
    sql`select cultivos.ultimo_dia_de_planilla_sin_costo()::text as hasta`,
  );
  return rows[0]?.hasta ?? null;
}

/** Lo vigente de toda la empresa que un inicio mal puesto haría contar dos veces, también en fincas que no se ven. */
export async function jornalesAnotados(): Promise<JornalesAnotados> {
  const { rows } = await ejecutorActual(bd).execute<Record<keyof JornalesAnotados, string | null>>(
    sql`select ultimo_de_cultivos::text as "ultimoDeCultivos", primero_del_dia::text as "primeroDelDia"
      from cultivos.jornales_anotados_de_la_empresa()`,
  );
  return rows[0]!;
}
