import { sql } from 'drizzle-orm';
import type { AvisoDeCierreDeModulo } from '../../../core/contratos/contabilidad.contratos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * A4: condonaciones del rango cuyo ingreso en planilla aún no se aprueba. Se cuentan todas las de la empresa
 * (`planilla.condonaciones_sin_planilla`) y nunca se da el monto a Contabilidad.
 */
export async function avisosDeCierreDePlanilla(rango: {
  desde: string;
  hasta: string;
}): Promise<AvisoDeCierreDeModulo[]> {
  const { rows } = await transaccionEnCurso().execute<{ cantidad: number }>(
    sql`select cantidad from planilla.condonaciones_sin_planilla(${rango.desde}::date, ${rango.hasta}::date)`,
  );
  return [
    {
      codigo: 'condonaciones_sin_planilla',
      etiqueta: 'Condonaciones del mes sin planilla aprobada',
      cantidad: rows[0]?.cantidad ?? 0,
      montoCentavos: null,
    },
  ];
}
