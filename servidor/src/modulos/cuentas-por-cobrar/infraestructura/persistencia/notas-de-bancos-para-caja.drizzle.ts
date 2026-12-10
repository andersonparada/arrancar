import { and, desc, eq, isNotNull, isNull, notInArray, or, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type {
  LecturaDeNotasParaLigar,
  NotaDeBancosCandidata,
} from '../../aplicacion/puertos/puertos-de-deposito-de-caja.js';
import type { NotaDeBancosParaLigar } from '../../dominio/nota-de-bancos-para-caja.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';

/** Los movimientos de Bancos que otro cobro o depósito ya usa (los de caja, sin el alcance de cajas). */
const idsEnUso = () => {
  const base = transaccionEnCurso();
  return [
    sql`(select movimiento_de_banco_id from cuentas_por_cobrar.depositos_de_caja_con_nota())`,
    base.select({ id: cobros.movimientoId }).from(cobros).where(isNotNull(cobros.movimientoId)),
    base.select({ id: depositosDeEfectivo.movimientoId }).from(depositosDeEfectivo),
  ];
};

/** Los conceptos de las notas que esperan su cobro: las contabiliza Cuentas por cobrar y no se ligan a un depósito. */
const CONCEPTOS_DE_COBRO = ['cobro_a_cliente', 'cobro_a_cliente_de_activo'];

/** Un crédito vigente de ese monto, que no es saldo inicial, inverso, de transferencia ni de otro documento, y que nadie usa. */
const condicionesDeUnaNotaLibre = (montoEnCentavos: number) => [
  eq(movimientosDeBancos.tipo, 'credito'),
  eq(movimientosDeBancos.monto, deCentavos(montoEnCentavos)),
  eq(movimientosDeBancos.moneda, 'GTQ'),
  eq(movimientosDeBancos.saldoInicial, false),
  isNull(movimientosDeBancos.anuladoEn),
  isNull(movimientosDeBancos.revertidoEn),
  isNull(movimientosDeBancos.revierteAId),
  isNull(movimientosDeBancos.moduloDeOrigen),
  isNull(movimientosDeBancos.transferenciaId),
  ...idsEnUso().map((subconsulta) => notInArray(movimientosDeBancos.id, subconsulta)),
];

const COLUMNAS_DE_LA_NOTA = {
  tipo: movimientosDeBancos.tipo,
  monto: movimientosDeBancos.monto,
  moneda: movimientosDeBancos.moneda,
  saldoInicial: movimientosDeBancos.saldoInicial,
  anuladoEn: movimientosDeBancos.anuladoEn,
  revertidoEn: movimientosDeBancos.revertidoEn,
  revierteAId: movimientosDeBancos.revierteAId,
  moduloDeOrigen: movimientosDeBancos.moduloDeOrigen,
  transferenciaId: movimientosDeBancos.transferenciaId,
};

/** Lee de Bancos (solo lectura, con la transacción en curso) lo que hace falta para ligar su nota a un depósito de caja. */
export class NotasDeBancosParaCajaDrizzle implements LecturaDeNotasParaLigar {
  async buscar(movimientoDeBancosId: string): Promise<NotaDeBancosParaLigar | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS_DE_LA_NOTA)
      .from(movimientosDeBancos)
      .where(eq(movimientosDeBancos.id, movimientoDeBancosId))
      .for('update');
    if (!fila) return null;
    return {
      tipo: fila.tipo,
      montoEnCentavos: aCentavos(fila.monto),
      saldoInicial: fila.saldoInicial,
      enQuetzales: fila.moneda === 'GTQ',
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
      .innerJoin(conceptos, eq(conceptos.id, movimientosDeBancos.conceptoId))
      .where(
        and(
          or(isNull(conceptos.claveDeSistema), notInArray(conceptos.claveDeSistema, CONCEPTOS_DE_COBRO)),
          ...condicionesDeUnaNotaLibre(montoEnCentavos),
        ),
      )
      .orderBy(desc(movimientosDeBancos.fecha), desc(movimientosDeBancos.creadoEn))
      .limit(50);
  }

  /** Los números de los depósitos de caja que usan ese movimiento de Bancos (cualquiera sea su estado). */
  async depositosQueLoUsan(movimientoDeBancosId: string): Promise<number[]> {
    const { rows } = await transaccionEnCurso().execute<{ numero: number }>(
      sql`select numero from cuentas_por_cobrar.depositos_de_caja_con_nota(${movimientoDeBancosId}::uuid)`,
    );
    return rows.map((fila) => fila.numero);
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
