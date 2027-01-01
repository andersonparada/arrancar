import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/** Con algo sin terminar de certificar, o rechazado por la SAT sin sustituta, no se apaga Factura electrónica, Ventas ni el Libro de ventas (§3.4). */
export async function impedimentoDeSolicitudes(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select facturacion_fel.empresas_con_solicitudes_sin_resolver(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  const empresas = `${total} ${total === 1 ? 'empresa' : 'empresas'} de la cuenta`;
  return `hay facturas sin terminar de certificar o rechazadas por la SAT sin sustituir en ${empresas}. Resuélvalas en Facturas por certificar o en la ficha de la venta.`;
}

/** Plataforma lo pregunta al listar, fuera de toda transacción: la función exige la cuenta fijada en la suya. */
function notasSinDecidirDe(cuentaId: string): Promise<number> {
  return bd.transaction(async (transaccion) => {
    await transaccion.execute(sql`select set_config('app.cuenta_id', ${cuentaId}, true)`);
    const resultado = await transaccion.execute<{ total: number }>(
      sql`select facturacion_fel.notas_rechazadas_sin_decidir(${cuentaId}::uuid) as total`,
    );
    return Number(resultado.rows[0]?.total ?? 0);
  });
}

/** Las notas rechazadas por la SAT sin decidir no impiden apagar: solo se avisan. */
export async function avisoDeNotasSinDecidir(cuentaId: string): Promise<string | null> {
  const total = await notasSinDecidirDe(cuentaId);
  if (total === 0) return null;
  const notas = total === 1 ? 'Hay 1 nota' : `Hay ${total} notas`;
  return `${notas} que la SAT rechazó sin decidir: conviene decidir en la ficha de la venta antes de apagar.`;
}
