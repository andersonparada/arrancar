import { sql, type SQL } from 'drizzle-orm';
import type { Transaccion } from '../../base-datos/conexion.js';
import { fijarTiemposDeEspera } from '../../base-datos/tiempos-de-espera.js';
import type { ContextoEmpresa } from '../aplicacion/contexto-empresa.js';

/**
 * Fija, solo para esta transacción, las variables que leen las políticas de Row
 * Level Security (`app.empresa_id`, `app.cuenta_id`, `app.usuario_id` y
 * `app.alcance_total`, `app.alcance_para_asignar`, `app.sin_asignar_al_crear` y `app.lecturas_reservadas`). Desde ese momento PostgreSQL solo deja ver y modificar
 * las filas de ese contexto, aunque la consulta no filtre. `tiempos` son los tiempos de espera de la transacción
 * (por omisión los de una transacción de trabajo).
 */
export async function fijarVariablesDeSeguridad(
  transaccion: Transaccion,
  contexto: ContextoEmpresa,
  tiempos: SQL = fijarTiemposDeEspera,
): Promise<void> {
  const alcanceTotal = (contexto.recursosAlcanceTotal ?? []).join(',');
  const paraAsignar = (contexto.recursosParaAsignar ?? []).join(',');
  const sinAsignar = contexto.sinAsignarAlCrear ? 'on' : '';
  const lecturas = (contexto.lecturasReservadas ?? []).join(',');
  await transaccion.execute(
    sql`select set_config('app.empresa_id', ${contexto.empresaId}, true),
               set_config('app.cuenta_id', ${contexto.cuentaId}, true),
               set_config('app.usuario_id', ${contexto.usuarioId}, true),
               set_config('app.alcance_total', ${alcanceTotal}, true),
               set_config('app.alcance_para_asignar', ${paraAsignar}, true),
               set_config('app.sin_asignar_al_crear', ${sinAsignar}, true),
               set_config('app.lecturas_reservadas', ${lecturas}, true),
               ${tiempos}`,
  );
}

/**
 * Fija solo la cuenta y el usuario, para el alta de una cuenta nueva: todavía no hay empresa. Sin usuario (la
 * siembra) `app.usuario_id` queda vacío y la autoría, nula.
 */
export async function fijarVariablesDeCuenta(
  transaccion: Transaccion,
  origen: { cuentaId: string; usuarioId: string | null },
): Promise<void> {
  await transaccion.execute(
    sql`select set_config('app.cuenta_id', ${origen.cuentaId}, true),
               set_config('app.usuario_id', ${origen.usuarioId ?? ''}, true),
               ${fijarTiemposDeEspera}`,
  );
}
