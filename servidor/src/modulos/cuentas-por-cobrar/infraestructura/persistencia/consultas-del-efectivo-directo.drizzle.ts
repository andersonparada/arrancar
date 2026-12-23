import { and, asc, eq, gte, lte, or, sql, type SQL } from 'drizzle-orm';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDelEfectivoDirecto,
  LineaDeDevolucionDelReporte,
  SaldosDelEfectivoDirecto,
} from '../../aplicacion/puertos/puertos-del-efectivo-directo.js';
import { cobros } from './cobros.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { saleDeSuRecibo } from './efectivo-por-depositar.sql.js';

/** El día de Guatemala en que se anuló la devolución `d`. */
const diaDeAnulacion = sql`(d.anulado_en at time zone 'America/Guatemala')::date`;

/** La devolución `d` contaba a esa fecha: hecha hasta ella y vigente o anulada después. */
const contabaAl = (fecha: string) =>
  sql`d.fecha <= ${fecha}::date and (d.estado = 'vigente' or ${diaDeAnulacion} > ${fecha}::date)`;

/** Las líneas en efectivo que contaban a la fecha, con el recibo del que salen si lo hay. */
const efectivoDevueltoAl = (fecha: string) => sql`
  from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  left join cuentas_por_cobrar.cobros on cuentas_por_cobrar.cobros.id = v.cobro_id
  where d.medio = 'efectivo' and ${contabaAl(fecha)}`;

const salio = sql`coalesce(${saleDeSuRecibo}, false)`;

/** Recibos directos con efectivo o cheque sin depositar a la fecha, netos de lo que salió de ellos. */
const porRecibo = (fecha: string) => sql`
  select coalesce(sum(cuentas_por_cobrar.cobros.monto - coalesce((
    select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
    join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
    where v.cobro_id = cuentas_por_cobrar.cobros.id and ${contabaAl(fecha)} and ${saleDeSuRecibo}
  ), 0)), 0)
  from cuentas_por_cobrar.cobros
  where cuentas_por_cobrar.cobros.forma = 'directo' and cuentas_por_cobrar.cobros.estado = 'vigente'
    and cuentas_por_cobrar.cobros.medio in ('efectivo', 'cheque') and cuentas_por_cobrar.cobros.fecha <= ${fecha}::date
    and not exists (
      select 1 from cuentas_por_cobrar.depositos_de_efectivo_recibos r
      join cuentas_por_cobrar.depositos_de_efectivo x on x.id = r.deposito_id
      where r.cobro_id = cuentas_por_cobrar.cobros.id and x.fecha <= ${fecha}::date
        and (x.estado = 'vigente' or x.fecha_de_anulacion > ${fecha}::date)
    )`;

const nombreDe = (usuarioId: SQL | typeof devoluciones.creadoPor) =>
  sql<
    string | null
  >`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from ${usuarios} u where u.id = ${usuarioId})`;

const columnas = {
  devolucionId: devoluciones.id,
  fecha: devoluciones.fecha,
  numero: devoluciones.numero,
  anioDeNumero: devoluciones.anioDeNumero,
  clienteNombre: terceros.nombreMostrar,
  cobroId: devolucionesDeSaldo.cobroId,
  recibo: sql<string>`coalesce(${cobros.numeroImpreso},
    nullif(concat_ws('-', ${documentosDeCartera.serie}, ${documentosDeCartera.numero}), ''), 'sin número')`,
  fechaDelRecibo: sql<string>`coalesce(${cobros.fecha}, ${documentosDeCartera.fechaEmision})::text`,
  origenDeLaNota: documentosDeCartera.origen,
  medio: devoluciones.medio,
  referencia: sql<string | null>`coalesce(${devoluciones.referencia}, ${movimientosDeBancos.referencia})`,
  monto: devolucionesDeSaldo.monto,
  registradoPor: nombreDe(devoluciones.creadoPor),
  autorizadoPor: nombreDe(sql`cuentas_por_cobrar.autorizadora_de_operacion(${devoluciones.autorizacionId})`),
  fechaDeAnulacion: sql<string | null>`(${devoluciones.anuladoEn} at time zone 'America/Guatemala')::date::text`,
};

/** Con fecha en el rango o anuladas dentro de él; de recibos directos, o en efectivo de cualquier origen. */
function delRango({ desde, hasta }: { desde: string; hasta: string }) {
  const anulada = sql`(${devoluciones.anuladoEn} at time zone 'America/Guatemala')::date`;
  return and(
    lte(devoluciones.fecha, hasta),
    or(gte(devoluciones.fecha, desde), sql`${anulada} between ${desde}::date and ${hasta}::date`),
    or(eq(cobros.forma, 'directo'), eq(devoluciones.medio, 'efectivo')),
  );
}

/** El efectivo de los cobros directos y sus devoluciones (RLS por empresa). */
export class ConsultasDelEfectivoDirectoDrizzle implements ConsultasDelEfectivoDirecto {
  async saldosAl(fecha: string): Promise<SaldosDelEfectivoDirecto> {
    const { rows } = await transaccionEnCurso().execute<{ recibos: string; sin_recibo: string; devuelto: string }>(sql`
      select (${porRecibo(fecha)})::text as recibos,
        (select coalesce(sum(v.monto), 0) ${efectivoDevueltoAl(fecha)} and not ${salio})::text as sin_recibo,
        (select coalesce(sum(v.monto), 0) ${efectivoDevueltoAl(fecha)}
          and (not ${salio} or cuentas_por_cobrar.cobros.estado = 'vigente'))::text as devuelto`);
    const [fila] = rows;
    const sinReciboCentavos = aCentavos(fila!.sin_recibo);
    return {
      porDepositarCentavos: aCentavos(fila!.recibos) - sinReciboCentavos,
      devueltoEnEfectivoCentavos: aCentavos(fila!.devuelto),
      sinReciboCentavos,
    };
  }

  async devolucionesDelRango(rango: { desde: string; hasta: string }): Promise<LineaDeDevolucionDelReporte[]> {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(devolucionesDeSaldo)
      .innerJoin(devoluciones, eq(devoluciones.id, devolucionesDeSaldo.devolucionId))
      .innerJoin(clientes, eq(clientes.id, devoluciones.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .leftJoin(cobros, eq(cobros.id, devolucionesDeSaldo.cobroId))
      .leftJoin(documentosDeCartera, eq(documentosDeCartera.id, devolucionesDeSaldo.abonoId))
      .leftJoin(movimientosDeBancos, eq(movimientosDeBancos.id, devoluciones.movimientoId))
      .where(delRango(rango))
      .orderBy(asc(devoluciones.fecha), asc(devoluciones.anioDeNumero), asc(devoluciones.numero));
    return filas.map(({ monto, origenDeLaNota, ...fila }) => ({
      ...fila,
      montoCentavos: aCentavos(monto),
      clases: origenDeLaNota ? [origenDeLaNota === 'venta_de_control' ? 'control' : 'formal'] : [],
    }));
  }
}
