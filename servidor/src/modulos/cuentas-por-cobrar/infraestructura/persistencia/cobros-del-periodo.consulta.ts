import { and, asc, between, eq, gte, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { FiltroDeCobrosRealizados } from '../../aplicacion/puertos/puertos-de-reportes-de-cartera.js';
import type { CobroDelPeriodo } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import { cobros } from './cobros.tablas.js';
import type { FormaDeCobro, MedioDeCobro } from './cobros.restricciones.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { documentoCuentaAlCorte, vigenteAlCorte } from './saldos.sql.js';

const fechaDeBaja = sql<string | null>`coalesce(${cobros.fechaDeAnulacion}, ${cobros.fechaDeRechazo})`;

/** Lo aplicado al día final a cargos de una clase (un traslado deja viva solo la del cargo de ese corte). */
const aplicadoA = (clase: 'formal' | 'control', corte: string) => sql<string>`coalesce((
  select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
  join ${documentos} on ${documentos.id} = a.cargo_id
  where a.cobro_id = ${cobros.id} and ${documentoCuentaAlCorte(corte)}
    and ${sql.raw(clase === 'control' ? '' : 'not ')}(${documentos.origen} = 'venta_de_control')
    and ${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha' }, corte)}), 0)::text`;

const retenido = sql<string>`coalesce((select sum(r.monto) from cuentas_por_cobrar.retenciones_aplicadas r
  where r.cobro_id = ${cobros.id} and (r.vigente or ${cobros.estado} <> 'vigente')), 0)::text`;

const devuelto = (corte: string) => sql<string>`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = ${cobros.id} and d.fecha <= ${corte}::date
    and (d.estado = 'vigente' or (d.anulado_en at time zone 'America/Guatemala')::date > ${corte}::date)), 0)::text`;

const columnas = (hasta: string) => ({
  id: cobros.id,
  fecha: cobros.fecha,
  numero: sql<string>`coalesce(${cobros.numeroImpreso}, ${cobros.numero}::text)`,
  clase: sql<
    'formal' | 'control'
  >`case ${cobros.claseDeRecibo} when 'pago_de_control' then 'control' else 'formal' end`,
  forma: cobros.forma,
  medio: cobros.medio,
  cuentaBancaria: cuentasBancarias.nombre,
  monto: cobros.monto,
  retenido,
  aplicadoFormal: aplicadoA('formal', hasta),
  aplicadoControl: aplicadoA('control', hasta),
  devuelto: devuelto(hasta),
  fechaDeBaja,
  estado: cobros.estado,
  motivoDeBaja: sql<string | null>`coalesce(${cobros.motivoDeAnulacion}, ${cobros.motivoDeRechazo})`,
  clienteId: cobros.clienteId,
  clienteNombre: terceros.nombreMostrar,
  nit: terceros.nit,
});

/** Con fecha en el período, o anulados o rechazados dentro de él; los saldos iniciales no son dinero cobrado. */
function condiciones(filtro: FiltroDeCobrosRealizados): (SQL | undefined)[] {
  const { desde, hasta, clienteId, forma, medio, cuentaBancariaId } = filtro;
  return [
    ne(cobros.forma, 'saldo_inicial'),
    lte(cobros.fecha, hasta),
    or(gte(cobros.fecha, desde), between(fechaDeBaja, desde, hasta)),
    clienteId ? eq(cobros.clienteId, clienteId) : undefined,
    forma ? eq(cobros.forma, forma as FormaDeCobro) : undefined,
    medio ? eq(cobros.medio, medio as MedioDeCobro) : undefined,
    cuentaBancariaId ? eq(movimientos.cuentaBancariaId, cuentaBancariaId) : undefined,
  ];
}

type Fila = Awaited<ReturnType<typeof leer>>[number];

const leer = (filtro: FiltroDeCobrosRealizados) =>
  transaccionEnCurso()
    .select(columnas(filtro.hasta))
    .from(cobros)
    .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .leftJoin(movimientos, eq(movimientos.id, cobros.movimientoId))
    .leftJoin(cuentasBancarias, eq(cuentasBancarias.id, movimientos.cuentaBancariaId))
    .where(and(...condiciones(filtro)))
    .orderBy(asc(cobros.fecha), asc(cobros.anioDeNumero), asc(cobros.numero));

function aCobro({ monto, retenido: r, aplicadoFormal, aplicadoControl, devuelto: d, ...fila }: Fila): CobroDelPeriodo {
  return {
    ...fila,
    montoCentavos: aCentavos(monto),
    retenidoCentavos: aCentavos(r),
    aplicadoFormalCentavos: aCentavos(aplicadoFormal),
    aplicadoControlCentavos: aCentavos(aplicadoControl),
    devueltoCentavos: aCentavos(d),
  };
}

export const cobrosDelPeriodo = async (filtro: FiltroDeCobrosRealizados): Promise<CobroDelPeriodo[]> =>
  (await leer(filtro)).map(aCobro);
