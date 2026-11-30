import { and, eq, sum } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldoDeCuentaEnElPeriodo, SaldosDePeriodo } from '../../aplicacion/puertos/puertos-de-cierre.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';
import { saldosDePeriodo } from './saldos-de-periodo.tablas.js';

const deLaClave = ({ ejercicio, mes }: ClaveDePeriodo) =>
  and(eq(saldosDePeriodo.ejercicio, ejercicio), eq(saldosDePeriodo.mes, mes));

/** Ambas tablas tienen seguridad por empresa (RLS): solo se ve y se escribe lo de la empresa activa. */
export class SaldosDePeriodoDrizzle implements SaldosDePeriodo {
  async calcular({ ejercicio, mes }: ClaveDePeriodo): Promise<SaldoDeCuentaEnElPeriodo[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuentaId: lineasDePartida.cuentaId,
        debe: sum(lineasDePartida.debe),
        haber: sum(lineasDePartida.haber),
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(eq(partidas.ejercicio, ejercicio), eq(partidas.mes, mes), eq(partidas.estado, 'contabilizada')))
      .groupBy(lineasDePartida.cuentaId)
      .orderBy(lineasDePartida.cuentaId);
    return filas.map((fila) => ({
      cuentaId: fila.cuentaId,
      debeCentavos: aCentavos(fila.debe ?? '0'),
      haberCentavos: aCentavos(fila.haber ?? '0'),
    }));
  }

  async guardar(clave: ClaveDePeriodo, saldos: readonly SaldoDeCuentaEnElPeriodo[]): Promise<void> {
    if (saldos.length === 0) return;
    const empresaId = contextoEnCurso().empresaId;
    await transaccionEnCurso()
      .insert(saldosDePeriodo)
      .values(
        saldos.map((saldo) => ({
          empresaId,
          ...clave,
          cuentaId: saldo.cuentaId,
          debe: deCentavos(saldo.debeCentavos),
          haber: deCentavos(saldo.haberCentavos),
        })),
      );
  }

  async obtener(clave: ClaveDePeriodo): Promise<SaldoDeCuentaEnElPeriodo[]> {
    const filas = await transaccionEnCurso()
      .select({ cuentaId: saldosDePeriodo.cuentaId, debe: saldosDePeriodo.debe, haber: saldosDePeriodo.haber })
      .from(saldosDePeriodo)
      .where(deLaClave(clave))
      .orderBy(saldosDePeriodo.cuentaId);
    return filas.map((fila) => ({
      cuentaId: fila.cuentaId,
      debeCentavos: aCentavos(fila.debe),
      haberCentavos: aCentavos(fila.haber),
    }));
  }

  async borrar(clave: ClaveDePeriodo): Promise<void> {
    await transaccionEnCurso().delete(saldosDePeriodo).where(deLaClave(clave));
  }
}
