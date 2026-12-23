import { sql } from 'drizzle-orm';
import type { AvisoDeCierreDeModulo } from '../../../core/contratos/contabilidad.contratos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * A4: condonaciones del rango cuyo ingreso en planilla aún no se aprueba. Se cuentan todas las de la empresa
 * (`planilla.condonaciones_sin_planilla`) y nunca se da el monto a Contabilidad. También cuántos reintegros siguen
 * por pagar (§37.23, punto 13): solo la cantidad, sin personas ni clase, y no bloquea.
 */
export async function avisosDeCierreDePlanilla(rango: {
  desde: string;
  hasta: string;
}): Promise<AvisoDeCierreDeModulo[]> {
  const { rows } = await transaccionEnCurso().execute<{ cantidad: number }>(
    sql`select cantidad from planilla.condonaciones_sin_planilla(${rango.desde}::date, ${rango.hasta}::date)`,
  );
  const reintegros = await transaccionEnCurso().execute<{ cantidad: number }>(
    sql`select planilla.reintegros_por_pagar_al(${rango.hasta}::date) as cantidad`,
  );
  return [
    {
      codigo: 'reintegros_por_pagar',
      etiqueta: 'Reintegros por pagar',
      cantidad: reintegros.rows[0]?.cantidad ?? 0,
      montoCentavos: null,
    },
    {
      codigo: 'condonaciones_sin_planilla',
      etiqueta: 'Condonaciones del mes sin planilla aprobada',
      cantidad: rows[0]?.cantidad ?? 0,
      montoCentavos: null,
    },
  ];
}
