import { and, eq, gte, inArray, isNull, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeAcumulado } from '../../aplicacion/puertos/consultas-de-acumulado.js';
import type { PeriodoDeAcumulado } from '../../dominio/aprobaciones/periodo-de-acumulado.js';
import { aCentavos } from '../../dominio/centavos.js';
import { conceptos } from './conceptos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { solicitudes } from './solicitudes.tablas.js';
import { transferencias } from './transferencias.tablas.js';

type Filtro = Parameters<ConsultasDeAcumulado['deUnBeneficiario']>[0];

const sumaDe = (monto: AnyPgColumn) => sql<string>`coalesce(sum(${monto}), 0)::numeric(14,2)::text`;

/** El resultado de una consulta de una sola suma, en centavos. */
async function enCentavos(consulta: PromiseLike<{ total: string }[]>): Promise<number> {
  const [fila] = await consulta;
  return aCentavos(fila?.total ?? '0');
}

const normalizado = (nombre: string) => sql`bancos.nombre_para_comparar(${nombre})`;

/** Los movimientos que cuentan: cheques y débitos que piden aprobación, vigentes, sueltos y del período. */
function movimientosQueCuentan({ beneficiario, periodo, excluirMovimientoId }: Filtro): SQL | undefined {
  return and(
    eq(movimientos.beneficiarioParaComparar, normalizado(beneficiario)),
    inArray(movimientos.tipo, ['cheque', 'debito']),
    or(eq(movimientos.tipo, 'cheque'), eq(conceptos.pideAprobacion, true)),
    isNull(movimientos.anuladoEn),
    isNull(movimientos.revertidoEn),
    isNull(movimientos.revierteAId),
    isNull(movimientos.transferenciaId),
    isNull(movimientos.parteDeApertura),
    eq(movimientos.saldoInicial, false),
    gte(movimientos.fecha, periodo.desde),
    lte(movimientos.fecha, periodo.hasta),
    excluirMovimientoId ? ne(movimientos.id, excluirMovimientoId) : undefined,
  );
}

/** Las solicitudes pendientes de esos tipos con fecha dentro del período. */
const solicitudesPendientes = (tipos: ('cheque' | 'nota_de_debito' | 'transferencia')[], periodo: PeriodoDeAcumulado) =>
  and(
    eq(solicitudes.estado, 'solicitada'),
    inArray(solicitudes.tipo, tipos),
    gte(solicitudes.fecha, periodo.desde),
    lte(solicitudes.fecha, periodo.hasta),
  );

/** La nota de la pata de origen de cada transferencia: lo que salió, ya en quetzales. */
const patasDeOrigen = and(
  eq(movimientos.transferenciaId, transferencias.id),
  eq(movimientos.cuentaBancariaId, transferencias.cuentaOrigenId),
  eq(movimientos.tipo, 'debito'),
  isNull(movimientos.revierteAId),
);

/**
 * La suma de lo ya pagado o pedido al mismo beneficiario (§3.4), siempre en quetzales (el umbral es uno solo): suma `monto_en_quetzales`. Usa los índices por beneficiario normalizado y fecha
 * (`movimientos_beneficiario_para_comparar_idx`, `solicitudes_beneficiario_idx`) y por cuenta destino; la seguridad por
 * empresa (RLS) limita todo a la empresa activa.
 */
export class ConsultasDeAcumuladoDrizzle implements ConsultasDeAcumulado {
  async deUnBeneficiario(filtro: Filtro): Promise<number> {
    const bd = transaccionEnCurso();
    const pagados = bd
      .select({ total: sumaDe(movimientos.montoEnQuetzales) })
      .from(movimientos)
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .where(movimientosQueCuentan(filtro));
    const pedidos = bd
      .select({ total: sumaDe(solicitudes.montoEnQuetzales) })
      .from(solicitudes)
      .where(
        and(
          solicitudesPendientes(['cheque', 'nota_de_debito'], filtro.periodo),
          eq(solicitudes.beneficiarioParaComparar, normalizado(filtro.beneficiario)),
        ),
      );
    return (await enCentavos(pagados)) + (await enCentavos(pedidos));
  }

  async deUnaCuentaDestino(filtro: { cuentaDestinoId: string; periodo: PeriodoDeAcumulado }): Promise<number> {
    const { cuentaDestinoId, periodo } = filtro;
    const bd = transaccionEnCurso();
    const hechas = bd
      .select({ total: sumaDe(movimientos.montoEnQuetzales) })
      .from(transferencias)
      .innerJoin(movimientos, patasDeOrigen)
      .where(
        and(
          eq(transferencias.cuentaDestinoId, cuentaDestinoId),
          isNull(transferencias.anuladaEn),
          gte(transferencias.fecha, periodo.desde),
          lte(transferencias.fecha, periodo.hasta),
        ),
      );
    const pedidas = bd
      .select({ total: sumaDe(solicitudes.montoEnQuetzales) })
      .from(solicitudes)
      .where(and(solicitudesPendientes(['transferencia'], periodo), eq(solicitudes.cuentaDestinoId, cuentaDestinoId)));
    return (await enCentavos(hechas)) + (await enCentavos(pedidas));
  }
}
