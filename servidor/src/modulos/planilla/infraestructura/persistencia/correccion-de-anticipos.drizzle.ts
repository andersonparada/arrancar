import { and, eq, sql } from 'drizzle-orm';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

/** Un anticipo ya entregado que no salió de Bancos ni de un retiro ni se cargó como saldo: se puede corregir. */
const seCorrige = (fila: Fila): boolean =>
  fila.clase === 'anticipo' &&
  fila.estado !== 'por_pagar' &&
  fila.movimientoId === null &&
  fila.fechaDeEntregaAnterior === null &&
  (fila.formaDePago === null || fila.formaDePago === 'efectivo_sin_banco');

/**
 * El día (en Guatemala) en que se registró la entrega del efectivo de cada anticipo que se puede corregir: tope de la fecha
 * de la entrega a otra persona (§37.27, 4). En una cadena de correcciones cuenta la primera. Sin entrega guardada (registro
 * antiguo), el día en que se creó o, si fue después, el del pago.
 */
export async function diasDeRegistroDeLaEntrega(filas: readonly Fila[]): Promise<Map<string, string>> {
  const ids = filas.filter(seCorrige).map((fila) => sql`${fila.id}::uuid`);
  if (ids.length === 0) return new Map();
  const { rows } = await transaccionEnCurso().execute<{ inicio: string; dia: string }>(
    sql`with recursive cadena(inicio, id) as (
          select d.id, d.id from planilla.descuentos_programados d where d.id in (${sql.join(ids, sql`, `)})
          union
          select c.inicio, d.id from cadena c
            join planilla.descuentos_programados d on d.corregido_en_descuento_id = c.id
        )
        select c.inicio, coalesce((e.entregado_en at time zone 'America/Guatemala')::date,
            greatest((d.creado_en at time zone 'America/Guatemala')::date, d.fecha_de_pago))::text as dia
          from cadena c
          join planilla.descuentos_programados d on d.id = c.id
          left join planilla.entregas_de_anticipos e on e.descuento_id = d.id and e.vigente
         where not exists (select 1 from planilla.descuentos_programados p where p.corregido_en_descuento_id = c.id)`,
  );
  return new Map(rows.map(({ inicio, dia }) => [inicio, dia]));
}

/** ¿El anticipo publicó la salida de su dinero? Lo dice el registro de eventos, para los registros sin forma de pago. */
export async function publicoSuSalida(descuentoId: string): Promise<boolean> {
  const [fila] = await transaccionEnCurso()
    .select({ id: registroDeEventos.id })
    .from(registroDeEventos)
    .where(
      and(
        eq(registroDeEventos.nombre, 'planilla.anticipo_pagado'),
        sql`${registroDeEventos.datos}->>'descuentoId' = ${descuentoId}`,
      ),
    )
    .limit(1);
  return fila !== undefined;
}
