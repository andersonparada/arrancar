/**
 * Soporte de las pruebas de pagos y reintegros: un movimiento de Bancos (cheque o nota) al que apuntan las llaves.
 * Se escribe directo en las tablas de Bancos porque las pruebas de tablas no pasan por sus casos de uso.
 */
import { eq, isNotNull } from 'drizzle-orm';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { bancos } from '../../../bancos/infraestructura/persistencia/bancos.tablas.js';
import { conciliaciones } from '../../../bancos/infraestructura/persistencia/conciliaciones.tablas.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';

let secuencia = 0;

/** Crea un banco, una cuenta y un concepto, y devuelve una función que crea movimientos de esa empresa. */
export async function prepararBancos(contexto: ContextoEmpresa): Promise<() => Promise<string>> {
  const { empresaId } = contexto;
  const { cuentaId, conceptoId } = await enTransaccionSegura(contexto, async (tx) => {
    const [banco] = await tx.insert(bancos).values({ empresaId, nombre: 'Banco de pruebas' }).returning();
    const [cuenta] = await tx
      .insert(cuentasBancarias)
      .values({
        empresaId,
        nombre: 'Cuenta de pruebas',
        bancoId: banco!.id,
        numero: '001',
        numeroNormalizado: '001',
        tipo: 'monetaria',
      })
      .returning();
    const [concepto] = await tx
      .insert(conceptos)
      .values({ empresaId, nombre: 'Pago a proveedores', aplicaA: 'ambos', actividadDeFlujo: 'operacion' })
      .returning();
    return { cuentaId: cuenta!.id, conceptoId: concepto!.id };
  });
  return async () => {
    secuencia += 1;
    const [fila] = await enTransaccionSegura(contexto, (tx) =>
      tx
        .insert(movimientos)
        .values({
          empresaId,
          cuentaBancariaId: cuentaId,
          tipo: 'cheque',
          fecha: '2026-03-10',
          monto: '100',
          montoEnQuetzales: '100',
          conceptoId,
          referencia: `CH${secuencia}`,
        })
        .returning(),
    );
    return fila!.id;
  };
}

export interface ConciliacionDePrueba {
  movimientoId: string;
  estado: 'elaborada' | 'autorizada';
  anio: number;
  mes: number;
}

/** Marca el movimiento en la conciliación de ese mes de su cuenta. */
export async function conciliar(contexto: ContextoEmpresa, pedido: ConciliacionDePrueba): Promise<void> {
  const { movimientoId, estado, anio, mes } = pedido;
  await enTransaccionSegura(contexto, async (tx) => {
    const [movimiento] = await tx.select().from(movimientos).where(eq(movimientos.id, movimientoId));
    const [conciliacion] = await tx
      .insert(conciliaciones)
      .values({
        empresaId: contexto.empresaId,
        cuentaBancariaId: movimiento!.cuentaBancariaId,
        anio,
        mes,
        hasta: new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10),
        estado,
        saldoEstadoDeCuenta: '0',
        fotoSaldoCalculadoEstadoDeCuenta: '0',
      })
      .returning();
    await tx.update(movimientos).set({ conciliacionId: conciliacion!.id }).where(eq(movimientos.id, movimientoId));
  });
}

/** Suelta los movimientos marcados y borra las conciliaciones de la empresa. */
export async function borrarConciliaciones(contexto: ContextoEmpresa): Promise<void> {
  await enTransaccionSegura(contexto, async (tx) => {
    await tx.update(movimientos).set({ conciliacionId: null }).where(isNotNull(movimientos.conciliacionId));
    await tx.delete(conciliaciones);
  });
}
