import { and, desc, eq, isNotNull, isNull, notInArray } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type {
  LecturaDeNotasParaLigar,
  NotaDeBancosCandidata,
} from '../../aplicacion/puertos/puertos-de-deposito-de-caja.js';
import type { NotaDeBancosParaLigar } from '../../dominio/nota-de-bancos-para-caja.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

/** Los movimientos de Bancos que otro cobro o depósito ya usa. */
const idsEnUso = () => {
  const base = transaccionEnCurso();
  return [
    base
      .select({ id: movimientosDeCaja.movimientoDeBancoId })
      .from(movimientosDeCaja)
      .where(isNotNull(movimientosDeCaja.movimientoDeBancoId)),
    base.select({ id: cobros.movimientoId }).from(cobros).where(isNotNull(cobros.movimientoId)),
    base.select({ id: depositosDeEfectivo.movimientoId }).from(depositosDeEfectivo),
  ];
};

/** Un crédito vigente de ese monto, que no es saldo inicial, inverso, de transferencia ni de otro documento, y que nadie usa. */
const condicionesDeUnaNotaLibre = (montoEnCentavos: number) => [
  eq(movimientosDeBancos.tipo, 'credito'),
  eq(movimientosDeBancos.monto, deCentavos(montoEnCentavos)),
  eq(movimientosDeBancos.saldoInicial, false),
  isNull(movimientosDeBancos.anuladoEn),
  isNull(movimientosDeBancos.revertidoEn),
  isNull(movimientosDeBancos.revierteAId),
  isNull(movimientosDeBancos.moduloDeOrigen),
  isNull(movimientosDeBancos.transferenciaId),
  ...idsEnUso().map((subconsulta) => notInArray(movimientosDeBancos.id, subconsulta)),
];

/** Lee de Bancos (solo lectura, con la transacción en curso) lo que hace falta para ligar su nota a un depósito de caja. */
export class NotasDeBancosParaCajaDrizzle implements LecturaDeNotasParaLigar {
  async buscar(movimientoDeBancosId: string): Promise<NotaDeBancosParaLigar | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        tipo: movimientosDeBancos.tipo,
        monto: movimientosDeBancos.monto,
        saldoInicial: movimientosDeBancos.saldoInicial,
        anuladoEn: movimientosDeBancos.anuladoEn,
        revertidoEn: movimientosDeBancos.revertidoEn,
        revierteAId: movimientosDeBancos.revierteAId,
        moduloDeOrigen: movimientosDeBancos.moduloDeOrigen,
        transferenciaId: movimientosDeBancos.transferenciaId,
      })
      .from(movimientosDeBancos)
      .where(eq(movimientosDeBancos.id, movimientoDeBancosId));
    if (!fila) return null;
    return {
      tipo: fila.tipo,
      montoEnCentavos: aCentavos(fila.monto),
      saldoInicial: fila.saldoInicial,
      sinEfecto: fila.anuladoEn !== null || fila.revertidoEn !== null,
      esInverso: fila.revierteAId !== null,
      tieneOrigen: fila.moduloDeOrigen !== null || fila.transferenciaId !== null,
      yaLigada: await this.loUsaOtro(movimientoDeBancosId),
    };
  }

  async candidatas(montoEnCentavos: number): Promise<NotaDeBancosCandidata[]> {
    return transaccionEnCurso()
      .select({
        id: movimientosDeBancos.id,
        fecha: movimientosDeBancos.fecha,
        cuentaBancaria: cuentasBancarias.nombre,
        referencia: movimientosDeBancos.referencia,
        beneficiario: movimientosDeBancos.beneficiario,
        monto: movimientosDeBancos.monto,
      })
      .from(movimientosDeBancos)
      .innerJoin(cuentasBancarias, eq(cuentasBancarias.id, movimientosDeBancos.cuentaBancariaId))
      .where(and(...condicionesDeUnaNotaLibre(montoEnCentavos)))
      .orderBy(desc(movimientosDeBancos.fecha), desc(movimientosDeBancos.creadoEn))
      .limit(50);
  }

  /** Los números de los depósitos de caja que usan ese movimiento de Bancos (cualquiera sea su estado). */
  async depositosQueLoUsan(movimientoDeBancosId: string): Promise<number[]> {
    const filas = await transaccionEnCurso()
      .select({ numero: movimientosDeCaja.numero })
      .from(movimientosDeCaja)
      .where(eq(movimientosDeCaja.movimientoDeBancoId, movimientoDeBancosId));
    return filas.map((fila) => fila.numero);
  }

  private async loUsaOtro(movimientoDeBancosId: string): Promise<boolean> {
    if ((await this.depositosQueLoUsan(movimientoDeBancosId)).length > 0) return true;
    const base = transaccionEnCurso();
    const deCobros = await base
      .select({ id: cobros.id })
      .from(cobros)
      .where(eq(cobros.movimientoId, movimientoDeBancosId))
      .limit(1);
    if (deCobros.length > 0) return true;
    const deEfectivo = await base
      .select({ id: depositosDeEfectivo.id })
      .from(depositosDeEfectivo)
      .where(eq(depositosDeEfectivo.movimientoId, movimientoDeBancosId))
      .limit(1);
    return deEfectivo.length > 0;
  }
}
