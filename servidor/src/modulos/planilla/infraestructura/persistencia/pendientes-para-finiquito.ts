import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { PendientesDeLaPersona } from '../../aplicacion/puertos/puertos-de-finiquito.js';

export type Fila = Record<string, string | number | boolean | null>;

export const lista = (valores: readonly string[], tipo: string) =>
  sql`array[${sql.join(
    valores.map((valor) => sql`${valor}::${sql.raw(tipo)}`),
    sql`, `,
  )}]::${sql.raw(tipo)}[]`;

const pendienteDe = (fila: Fila, dias: ReadonlyMap<string, number>): PendientesDeLaPersona => ({
  novedades: Number(fila['novedades_pendientes']),
  recibosSinAprobar: Number(fila['recibos_sin_aprobar']),
  ordinariaSinAprobar: fila['ordinaria_sin_aprobar'] === true,
  diasSinCompletar: dias.get(String(fila['trabajador_id'])) ?? 0,
});

/** Lo que impide liquidar a cada persona: lo que no está aprobado y sus días de cuadrilla todavía sin novedad. */
export async function pendientesParaFiniquito(
  planilla: PlanillaParaLeer,
  personas: readonly { trabajadorId: string; fechaDeFin: string }[],
): Promise<Map<string, PendientesDeLaPersona>> {
  if (personas.length === 0) return new Map();
  const ids = lista(
    personas.map(({ trabajadorId }) => trabajadorId),
    'uuid',
  );
  const fines = lista(
    personas.map(({ fechaDeFin }) => fechaDeFin),
    'date',
  );
  const conDias = await transaccionEnCurso().execute<Fila>(
    sql`select * from planilla.dias_sin_completar_para_finiquito(${ids}, ${fines})`,
  );
  const dias = new Map(conDias.rows.map((fila) => [String(fila['trabajador_id']), Number(fila['dias'])]));
  const { rows } = await transaccionEnCurso().execute<Fila>(
    sql`select * from planilla.pendientes_para_finiquito(${planilla.planillaId}::uuid, ${planilla.grupoDePagoId}::uuid, ${ids}, ${fines})`,
  );
  return new Map(rows.map((fila) => [String(fila['trabajador_id']), pendienteDe(fila, dias)]));
}
