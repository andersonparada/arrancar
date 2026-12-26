import { and, between, eq, gte, inArray, lte, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { FilaDeCobro } from '../../aplicacion/puertos/puertos-de-cobros.js';
import type { CobroDirectoDelRango } from '../../aplicacion/puertos/puertos-del-efectivo-directo.js';
import { autorizacionDelCobro } from './autorizacion-del-cobro.sql.js';
import { cobros } from './cobros.tablas.js';
import { cobroContabaAl } from './vigencia-al-corte.sql.js';

/** El nombre completo de un usuario; nulo si no lo hay. */
export const nombreDe = (usuarioId: SQL | SQLWrapper) =>
  sql<
    string | null
  >`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from ${usuarios} u where u.id = ${usuarioId})`;

/** Los directos con fecha en el rango y los anteriores anulados o rechazados dentro de él. */
export const directosDelPeriodo = ({ desde, hasta }: { desde: string; hasta: string }) =>
  and(
    eq(cobros.forma, 'directo'),
    lte(cobros.fecha, hasta),
    or(
      gte(cobros.fecha, desde),
      between(cobros.fechaDeAnulacion, desde, hasta),
      between(cobros.fechaDeRechazo, desde, hasta),
    ),
  );

const AUTORIZACION = autorizacionDelCobro({
  id: sql.raw('cuentas_por_cobrar.cobros.id'),
  ventaId: sql.raw('cuentas_por_cobrar.cobros.venta_id'),
  creadoEn: sql.raw('cuentas_por_cobrar.cobros.creado_en'),
});

const columnasDeLaBaja = (corte: string) => ({
  id: cobros.id,
  contabaAlHasta: sql<boolean>`${cobroContabaAl(corte)}`,
  autorizo: nombreDe(sql`(${AUTORIZACION}->>'autorizadaPor')::uuid`),
  autoaprobada: sql<boolean | null>`(${AUTORIZACION}->>'autoaprobada')::boolean`,
  fecha: cobros.fechaDeAnulacion,
  motivo: cobros.motivoDeAnulacion,
  anuladoPor: nombreDe(cobros.anuladoPor),
  rechazadoPor: nombreDe(cobros.rechazadoPor),
  autorizadoPor: nombreDe(sql`cuentas_por_cobrar.autorizadora_de_operacion(${cobros.autorizacionDeAnulacionId})`),
  sinOtraPersona: sql<boolean>`coalesce(cuentas_por_cobrar.autorizadora_de_operacion(${cobros.autorizacionDeAnulacionId})
    = ${cobros.anuladoPor}, true)`,
});

/** A cada cobro le suma si contaba al corte, los datos de su anulación y quién rechazó su cheque. */
export async function conSuBaja(filas: FilaDeCobro[], corte: string): Promise<CobroDirectoDelRango[]> {
  const bajas = await transaccionEnCurso()
    .select(columnasDeLaBaja(corte))
    .from(cobros)
    .where(
      inArray(
        cobros.id,
        filas.map(({ cobro }) => cobro.id),
      ),
    );
  const porId = new Map(bajas.map((baja) => [baja.id, baja]));
  return filas.map((fila) => {
    const { contabaAlHasta, fecha, motivo, rechazadoPor, autorizo, autoaprobada, ...quienes } = porId.get(
      fila.cobro.id,
    )!;
    const { anuladoPor, autorizadoPor, sinOtraPersona } = quienes;
    const anulacion = fecha ? { fecha, motivo: motivo!, anuladoPor, autorizadoPor, sinOtraPersona } : null;
    const autorizacion = autorizo ? { autorizadoPor: autorizo, autoaprobada: autoaprobada === true } : null;
    return { ...fila, contabaAlHasta, anulacion, rechazadoPor, autorizacion };
  });
}
