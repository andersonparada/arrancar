import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  BandejaDeBancos,
  ChequePendiente,
  PagoSustitutoPosible,
} from '../../aplicacion/puertos/puertos-de-cheques-anulados.js';
import type { ChequeAnulado } from '../../dominio/decision-de-cheque-anulado.js';
import { numeroDelPago } from '../../dominio/pagos.js';
import { pagos } from './pagos.tablas.js';

type Fila = Record<string, string | number | boolean | null>;

/** Un cheque de la carga inicial anulado: revertido, con su inverso de concepto `anulacion_de_apertura`. */
const CHEQUE_ANULADO = sql`
  select m.id::text as id, i.id::text as inverso_id, m.cuenta_bancaria_id::text as cuenta_bancaria_id,
         m.referencia, m.fecha::text as fecha, m.monto::text as monto, m.beneficiario,
         i.fecha::text as fecha_del_inverso
    from bancos.movimientos m
    join bancos.movimientos i on i.revierte_a_id = m.id
    join bancos.conceptos c on c.id = i.concepto_id and c.clave_de_sistema = 'anulacion_de_apertura'
   where m.parte_de_apertura = 'cheque_en_circulacion' and m.revertido_en is not null`;

const SIN_DECISION_VIGENTE = sql`
  and not exists (select 1 from cuentas_por_pagar.cheques_de_apertura_anulados d
                   where d.movimiento_id = m.id and d.estado = 'vigente')`;

const texto = (valor: unknown): string | null => (valor === null || valor === undefined ? null : String(valor));

function aCheque(fila: Fila): ChequeAnulado {
  return {
    movimientoId: String(fila.id),
    inversoId: String(fila.inverso_id),
    cuentaBancariaId: String(fila.cuenta_bancaria_id),
    numeroDeCheque: texto(fila.referencia),
    fecha: String(fila.fecha),
    montoCentavos: aCentavos(String(fila.monto)),
    beneficiario: texto(fila.beneficiario),
    fechaDelInverso: String(fila.fecha_del_inverso),
  };
}

const ids = (movimientoIds: readonly string[]): SQL =>
  sql.join(
    movimientoIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );

/** Lo que Cuentas por pagar lee de las tablas de Bancos; la seguridad por empresa (RLS) limita todo a la empresa activa. */
export class BandejaDeBancosDrizzle implements BandejaDeBancos {
  async bloquearCheque(movimientoId: string): Promise<ChequeAnulado | null> {
    const { rows } = await transaccionEnCurso().execute(
      sql`${CHEQUE_ANULADO} and m.id = ${movimientoId}::uuid for update of m`,
    );
    return rows[0] ? aCheque(rows[0] as Fila) : null;
  }

  async pendientes(): Promise<ChequePendiente[]> {
    const { rows } = await transaccionEnCurso().execute(
      sql`${CHEQUE_ANULADO} ${SIN_DECISION_VIGENTE} order by i.fecha desc, m.referencia, m.id`,
    );
    const cheques = (rows as Fila[]).map(aCheque);
    const referidos = await this.pagosQueLosRefieren(cheques.map(({ movimientoId }) => movimientoId));
    return cheques.map((cheque) => ({ ...cheque, pagosQueLoRefieren: referidos.get(cheque.movimientoId) ?? [] }));
  }

  async cheques(movimientoIds: readonly string[]): Promise<Map<string, ChequeAnulado>> {
    if (movimientoIds.length === 0) return new Map();
    const { rows } = await transaccionEnCurso().execute(sql`${CHEQUE_ANULADO} and m.id in (${ids(movimientoIds)})`);
    return new Map((rows as Fila[]).map((fila) => [String(fila.id), aCheque(fila)]));
  }

  async pagosSustitutosPosibles(movimientoId: string, desde: string): Promise<PagoSustitutoPosible[]> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select m.id::text as id, m.tipo, m.referencia, m.fecha::text as fecha, m.monto::text as monto, m.beneficiario,
             m.cuenta_bancaria_id::text as cuenta_bancaria_id,
             (m.beneficiario_para_comparar is not null and m.beneficiario_para_comparar = o.beneficiario_para_comparar) as mismo
        from bancos.movimientos o, bancos.movimientos m
       where o.id = ${movimientoId}::uuid
         and m.tipo in ('debito', 'cheque') and m.anulado_en is null and m.revertido_en is null
         and m.revierte_a_id is null and m.parte_de_apertura is null and m.saldo_inicial = false
         and m.transferencia_id is null and m.modulo_de_origen is null and m.fecha >= ${desde}::date
       order by mismo desc, m.fecha desc, m.id
       limit 200`);
    return (rows as Fila[]).map(aPagoSustituto);
  }

  private async pagosQueLosRefieren(movimientoIds: readonly string[]) {
    const referidos = new Map<string, Array<{ pagoId: string; numero: string }>>();
    if (movimientoIds.length === 0) return referidos;
    const filas = await transaccionEnCurso()
      .select({
        movimientoId: pagos.chequeDeAperturaReferidoId,
        pagoId: pagos.id,
        numero: pagos.numero,
        anio: pagos.anioDeNumero,
      })
      .from(pagos)
      .where(and(eq(pagos.estado, 'vigente'), inArray(pagos.chequeDeAperturaReferidoId, [...movimientoIds])));
    for (const { movimientoId, pagoId, numero, anio } of filas) {
      const lista = referidos.get(movimientoId!) ?? [];
      lista.push({ pagoId, numero: numeroDelPago(numero, anio) });
      referidos.set(movimientoId!, lista);
    }
    return referidos;
  }
}

function aPagoSustituto(fila: Fila): PagoSustitutoPosible {
  return {
    movimientoId: String(fila.id),
    tipo: fila.tipo === 'cheque' ? 'cheque' : 'debito',
    numero: texto(fila.referencia),
    fecha: String(fila.fecha),
    montoCentavos: aCentavos(String(fila.monto)),
    beneficiario: texto(fila.beneficiario),
    cuentaBancariaId: String(fila.cuenta_bancaria_id),
    delMismoBeneficiario: fila.mismo === true,
  };
}
