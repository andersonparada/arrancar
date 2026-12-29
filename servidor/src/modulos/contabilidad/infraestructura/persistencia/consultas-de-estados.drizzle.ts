import { and, eq, ne, not, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeEstados } from '../../aplicacion/puertos/puertos-de-estados.js';
import type { RangoDeFechas } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type { CuentaDeEstado } from '../../dominio/estados/estado.js';
import { compararCodigos } from '../../dominio/reportes/seleccion-de-cuentas.js';
import { esDeApertura } from './condicion-de-apertura.js';
import { hayCierreHasta, soloMuevePatrimonio } from './condicion-de-cierre.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';
import { contabilizadasHasta } from './sumas-de-reportes.js';

const saldo = sql<string>`coalesce(sum(${lineasDePartida.debe} - ${lineasDePartida.haber}), 0)`;

/** Los saldos con signo por cuenta de las líneas que cumplen la condición. */
async function saldosDe(condicion: SQL | undefined): Promise<Map<string, number>> {
  const filas = await transaccionEnCurso()
    .select({ cuentaId: lineasDePartida.cuentaId, saldo })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .where(condicion)
    .groupBy(lineasDePartida.cuentaId);
  return new Map(filas.map((fila) => [fila.cuentaId, aCentavos(fila.saldo)]));
}

/**
 * Una apertura del 1 de enero trae resultados de ejercicios anteriores; una apertura posterior trae los del ejercicio en
 * curso (NIIF Pymes 6.3 c). Solo esta última cuenta como movimiento del ejercicio.
 */
const aperturaDentroDelEjercicio = () => or(not(esDeApertura()), sql`to_char(${partidas.fecha}, 'MM-DD') <> '01-01'`);

/** Las tablas tienen seguridad por empresa (RLS): solo se cuenta lo de la empresa activa. */
export class ConsultasDeEstadosDrizzle implements ConsultasDeEstados {
  async cuentas(): Promise<CuentaDeEstado[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: cuentas.id,
        codigo: cuentas.codigo,
        nombre: cuentas.nombre,
        naturaleza: cuentas.naturaleza,
        tipo: cuentas.tipo,
        rubro: cuentas.rubro,
        corriente: cuentas.corriente,
        claseDeFlujo: cuentas.claseDeFlujo,
        esDeDetalle: cuentas.esDeDetalle,
      })
      .from(cuentas);
    return filas.sort((a, b) => compararCodigos(a.codigo, b.codigo));
  }

  saldosAFecha(corte: string): Promise<Map<string, number>> {
    return saldosDe(contabilizadasHasta(corte));
  }

  saldosAlInicio(rango: RangoDeFechas): Promise<Map<string, number>> {
    return saldosDe(
      and(contabilizadasHasta(rango.hasta), or(sql`${partidas.fecha} < ${rango.desde}::date`, esDeApertura())),
    );
  }

  movimientosDelRango(
    rango: RangoDeFechas,
    opciones: { incluirCierre: boolean; incluirApertura: boolean; omitirSoloPatrimonio?: boolean },
  ): Promise<Map<string, number>> {
    return saldosDe(
      and(
        contabilizadasHasta(rango.hasta),
        sql`${partidas.fecha} >= ${rango.desde}::date`,
        opciones.incluirApertura ? aperturaDentroDelEjercicio() : not(esDeApertura()),
        opciones.incluirCierre ? undefined : ne(partidas.tipo, 'cierre'),
        opciones.omitirSoloPatrimonio ? not(and(hayCierreHasta(rango.hasta), soloMuevePatrimonio())!) : undefined,
      ),
    );
  }

  async hayCierreHasta(corte: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ hay: sql<boolean>`true` })
      .from(partidas)
      .where(and(eq(partidas.tipo, 'cierre'), contabilizadasHasta(corte)))
      .limit(1);
    return fila !== undefined;
  }

  saldosLlevadosAlResultado(rango: RangoDeFechas, { conCierre }: { conCierre: boolean }): Promise<Map<string, number>> {
    const apertura = and(esDeApertura(), aperturaDentroDelEjercicio());
    return saldosDe(
      and(
        contabilizadasHasta(rango.hasta),
        sql`${partidas.fecha} >= ${rango.desde}::date`,
        conCierre ? or(eq(partidas.tipo, 'cierre'), apertura) : apertura,
      ),
    );
  }

  saldosDeLaAperturaDelDia(fecha: string): Promise<Map<string, number>> {
    return saldosDe(and(eq(partidas.estado, 'contabilizada'), esDeApertura(), sql`${partidas.fecha} = ${fecha}::date`));
  }

  saldosDeLaApertura(): Promise<Map<string, number>> {
    return saldosDe(and(eq(partidas.estado, 'contabilizada'), esDeApertura()));
  }
}
