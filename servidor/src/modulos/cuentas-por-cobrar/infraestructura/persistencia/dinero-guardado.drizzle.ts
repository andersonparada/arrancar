import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DineroGuardado,
  RenglonPorConcepto,
  SaldosDelDinero,
} from '../../aplicacion/puertos/puerto-del-dinero-guardado.js';
import { recibosPendientesAl, renglonesHasta } from './dinero-guardado.sql.js';

const filasDe = async (consulta: SQL): Promise<Array<Record<string, string>>> =>
  (await transaccionEnCurso().execute<Record<string, string>>(consulta)).rows;

const saldoEfectivo = (fecha: SQL) => sql`(select coalesce(sum(monto), 0) from renglones
  where medio = 'efectivo' and fecha <= ${fecha})`;

/** El dinero guardado sumado de sus renglones (RLS por empresa). */
export class DineroGuardadoDrizzle implements DineroGuardado {
  async saldosAl(fecha: string): Promise<SaldosDelDinero> {
    const [fila] = await filasDe(sql`${renglonesHasta(fecha)} select
      coalesce(sum(monto) filter (where medio = 'efectivo'), 0)::text as efectivo,
      coalesce(sum(monto) filter (where medio = 'cheque'), 0)::text as cheques from renglones`);
    return { efectivoCentavos: aCentavos(fila!['efectivo']!), chequesCentavos: aCentavos(fila!['cheques']!) };
  }

  async porConcepto({ desde, hasta }: { desde: string; hasta: string }): Promise<RenglonPorConcepto[]> {
    const filas = await filasDe(sql`${renglonesHasta(hasta)}
      select concepto, medio, sum(monto)::text as monto from renglones where fecha >= ${desde}::date
      group by concepto, medio order by concepto, medio`);
    return filas.map(({ concepto, medio, monto }) => ({
      ...({ concepto, medio } as Pick<RenglonPorConcepto, 'concepto' | 'medio'>),
      centavos: aCentavos(monto!),
    }));
  }

  async antesDelPrimerConteo(fecha: string): Promise<boolean> {
    const [fila] = await filasDe(sql`select (exists (select 1 from cuentas_por_cobrar.ajustes_de_conteo a
      where a.tipo = 'saldo_inicial' and a.estado = 'vigente' and a.fecha > ${fecha}::date))::text as antes`);
    return fila!['antes'] === 'true';
  }

  async seLlevaAl(fecha: string): Promise<boolean> {
    const [fila] = await filasDe(sql`${renglonesHasta(fecha)} select (exists (select 1 from renglones)
      and not exists (select 1 from cuentas_por_cobrar.ajustes_de_conteo a
        where a.tipo = 'saldo_inicial' and a.estado = 'vigente' and a.fecha > ${fecha}::date))::text as lleva`);
    return fila!['lleva'] === 'true';
  }

  async menorSaldo(desde: string, hasta: string, sinPagoDeCompraId?: string): Promise<number> {
    const [fila] = await filasDe(sql`${renglonesHasta(hasta, sinPagoDeCompraId)},
      dias as (select fecha, sum(monto) as neto from renglones where medio = 'efectivo' group by fecha),
      corridos as (select fecha, sum(neto) over (order by fecha) as saldo from dias)
      select least(${saldoEfectivo(sql`${desde}::date`)},
        (select min(saldo) from corridos where fecha > ${desde}::date))::text as menor`);
    return aCentavos(fila!['menor']!);
  }

  async ventasEnEfectivoPorDia(hasta: string): Promise<Array<{ fecha: string; centavos: number }>> {
    const filas = await filasDe(sql`${renglonesHasta(hasta)}
      select fecha::text as fecha, sum(monto)::text as monto from renglones
      where medio = 'efectivo' and concepto in ('venta', 'venta_anulada')
      group by fecha having sum(monto) <> 0 order by fecha desc`);
    return filas.map(({ fecha, monto }) => ({ fecha: fecha!, centavos: aCentavos(monto!) }));
  }

  async restoAl(fecha: string): Promise<number> {
    const [fila] = await filasDe(sql`${renglonesHasta(fecha)}
      select (${saldoEfectivo(sql`${fecha}::date`)} - (${recibosPendientesAl(fecha)}))::text as resto`);
    return aCentavos(fila!['resto']!);
  }

  async restosDeDepositosPosteriores(fecha: string): Promise<number[]> {
    const dias = await filasDe(sql`select distinct fecha::text as fecha from cuentas_por_cobrar.depositos_de_efectivo
      where estado = 'vigente' and monto_sin_recibo > 0 and fecha > ${fecha}::date order by 1`);
    const restos: number[] = [];
    for (const dia of dias) restos.push(await this.restoAl(dia['fecha']!));
    return restos;
  }
}
