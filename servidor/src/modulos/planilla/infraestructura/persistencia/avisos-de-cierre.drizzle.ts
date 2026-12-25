import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AvisoDeCierreDeModulo } from '../../../core/contratos/contabilidad.contratos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * A4: condonaciones del rango cuyo ingreso en planilla aún no se aprueba. Se cuentan todas las de la empresa
 * (`planilla.condonaciones_sin_planilla`) y nunca se da el monto a Contabilidad. También cuántos reintegros siguen
 * por pagar (§37.23, punto 13) y cuántos pagos de retenciones sin Bancos salieron por cheque o transferencia (§43.16,
 * A3), que la partida acreditó a la caja: solo la cantidad, sin personas ni clase, y no bloquea.
 */
export async function avisosDeCierreDePlanilla({
  desde,
  hasta,
}: {
  desde: string;
  hasta: string;
}): Promise<AvisoDeCierreDeModulo[]> {
  return [
    await aviso(
      { codigo: 'reintegros_por_pagar', etiqueta: 'Reintegros por pagar' },
      sql`select planilla.reintegros_por_pagar_al(${hasta}::date) as cantidad`,
    ),
    await aviso(
      { codigo: 'condonaciones_sin_planilla', etiqueta: 'Condonaciones del mes sin planilla aprobada' },
      sql`select cantidad from planilla.condonaciones_sin_planilla(${desde}::date, ${hasta}::date)`,
    ),
    await aviso(
      {
        codigo: 'retenciones_sin_efectivo',
        etiqueta: 'Retenciones pagadas por cheque o transferencia sin Bancos: pase la salida de la caja al banco',
      },
      sql`select planilla.pagos_de_retencion_sin_efectivo(${desde}::date, ${hasta}::date) as cantidad`,
    ),
  ];
}

/** Con el estimado solo para quien ve montos: es el costo que ese mes todavía no tiene. */
export function avisoDeLaboresSinPlanilla({
  labores,
  estimado,
}: {
  labores: number;
  estimado: string | null;
}): AvisoDeCierreDeModulo {
  return {
    codigo: 'labores_sin_planilla',
    etiqueta: 'Labores sin planilla aprobada',
    cantidad: labores,
    montoCentavos: estimado === null ? null : aCentavos(estimado),
  };
}

/** Solo la cantidad: el monto nunca se le da a Contabilidad. */
async function aviso(
  { codigo, etiqueta }: { codigo: string; etiqueta: string },
  consulta: SQL,
): Promise<AvisoDeCierreDeModulo> {
  const { rows } = await transaccionEnCurso().execute<{ cantidad: number | string }>(consulta);
  return { codigo, etiqueta, cantidad: Number(rows[0]?.cantidad ?? 0), montoCentavos: null };
}
