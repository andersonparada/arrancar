import { eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type { NotaParaCobrar, NotasDeBancos } from '../../aplicacion/puertos/puertos-de-cobros.js';

/** La clave del concepto de sistema que Bancos usa como marca de «nota para Ventas y cobros». */
const CLAVE_DE_LA_MARCA = 'cobro_a_cliente';

/** Una nota de crédito suelta (sin transferencia, sin origen, que no es saldo inicial ni inverso), vigente y marcada. */
const esLigable = sql<boolean>`(
  ${movimientos.tipo} = 'credito' and ${movimientos.moneda} = 'GTQ' and not ${movimientos.saldoInicial}
  and ${movimientos.transferenciaId} is null and ${movimientos.revierteAId} is null
  and ${movimientos.moduloDeOrigen} is null
  and ${movimientos.anuladoEn} is null and ${movimientos.revertidoEn} is null
  and exists (
    select 1 from ${conceptos}
    where ${conceptos.id} = ${movimientos.conceptoId} and ${conceptos.claveDeSistema} = ${CLAVE_DE_LA_MARCA}
  )
)`;

/**
 * Lee las notas de Bancos (el `usaTablasDe` lo permite, solo lectura; las tablas tienen RLS por empresa) y bloquea la
 * que se va a ligar, para que dos cobros a la vez no usen la misma nota.
 */
export class NotasDeBancosDrizzle implements NotasDeBancos {
  async cuentaDe(movimientoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ cuentaBancariaId: movimientos.cuentaBancariaId })
      .from(movimientos)
      .where(eq(movimientos.id, movimientoId));
    return fila?.cuentaBancariaId ?? null;
  }

  async bloquear(movimientoId: string): Promise<NotaParaCobrar | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        movimientoId: movimientos.id,
        cuentaBancariaId: movimientos.cuentaBancariaId,
        fecha: movimientos.fecha,
        monto: movimientos.monto,
        numero: movimientos.numero,
        ligable: esLigable,
      })
      .from(movimientos)
      .where(eq(movimientos.id, movimientoId))
      .for('update');
    if (!fila) return null;
    const { monto, ...resto } = fila;
    return { ...resto, montoCentavos: aCentavos(monto) };
  }
}
