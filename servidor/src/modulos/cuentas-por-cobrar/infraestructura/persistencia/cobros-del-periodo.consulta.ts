import { and, asc, between, eq, gte, lte, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { FiltroDeCobrosRealizados } from '../../aplicacion/puertos/puertos-de-reportes-de-cartera.js';
import type { CobroDelPeriodo } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import { condicionDeControl, condicionDeDevolucion, TIPO_DEL_DOCUMENTO } from './clase-del-documento.sql.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { columnasDeApertura } from './detalle-de-apertura.sql.js';
import { diaDeGuatemala, documentoCuentaAlCorte, vigenteAlCorte } from './saldos.sql.js';

const fechaDeBaja = sql<string | null>`coalesce(${cobros.fechaDeAnulacion}, ${cobros.fechaDeRechazo})`;

/** El día al que se mide el recibo: el final del período o, si se dio de baja en él, el anterior a la baja. */
const diaDeMedida = (hasta: string): SQL => sql`least(${hasta}::date, ${fechaDeBaja} - 1)`;

const BAJA_DEL_COBRO = 'cuentas_por_cobrar.cobros.fecha_de_rechazo, cuentas_por_cobrar.cobros.fecha_de_anulacion';

/** Lo aplicado a cargos de una clase (un traslado deja viva solo la del cargo de ese día); o solo a lo devuelto. */
const aplicadoA = (clase: 'formal' | 'control', corte: SQL, condicion = sql`true`) => sql<string>`coalesce((
  select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
  join ${documentos} on ${documentos.id} = a.cargo_id
  where a.cobro_id = ${cobros.id} and ${documentoCuentaAlCorte(corte)}
    and ${sql.raw(clase === 'control' ? '' : 'not ')}(${sql.raw(condicionDeControl(TIPO_DEL_DOCUMENTO))}) and ${condicion}
    and ${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha', baja: BAJA_DEL_COBRO }, corte)}), 0)::text`;

/**
 * Lo retenido al mismo día que lo aplicado: cuenta lo vigente y lo que se quitó, o se anuló con el recibo, después de él.
 * El rechazo del cheque no la da de baja (V-7).
 */
const retenido = (
  corte: SQL,
) => sql<string>`coalesce((select sum(r.monto) from cuentas_por_cobrar.retenciones_aplicadas r
  where r.cobro_id = ${cobros.id} and (r.vigente or
    least(${cobros.fechaDeAnulacion}, ${sql.raw(diaDeGuatemala('r.actualizado_en'))}) > ${corte})), 0)::text`;

const devuelto = (corte: SQL) => sql<string>`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = ${cobros.id} and d.fecha <= ${corte}
    and (d.estado = 'vigente' or (d.anulado_en at time zone 'America/Guatemala')::date > ${corte})), 0)::text`;

const DE_LO_DEVUELTO = sql.raw(condicionDeDevolucion(TIPO_DEL_DOCUMENTO));

/** De lo aplicado, lo que fue a lo devuelto de cheques rechazados. */
const aLoDevuelto = (corte: SQL) => ({
  devueltoDeChequesFormal: aplicadoA('formal', corte, DE_LO_DEVUELTO),
  devueltoDeChequesControl: aplicadoA('control', corte, DE_LO_DEVUELTO),
});

const columnas = (corte: SQL) => ({
  ...columnasDeApertura,
  id: cobros.id,
  fecha: cobros.fecha,
  numero: sql<string>`coalesce(${cobros.numeroImpreso}, ${cobros.numero}::text)`,
  clase: sql<
    'formal' | 'control'
  >`case ${cobros.claseDeRecibo} when 'pago_de_control' then 'control' else 'formal' end`,
  forma: cobros.forma,
  medio: cobros.medio,
  cuentaBancariaId: movimientos.cuentaBancariaId,
  cuentaBancaria: cuentasBancarias.nombre,
  monto: cobros.monto,
  retenido: retenido(corte),
  aplicadoFormal: aplicadoA('formal', corte),
  aplicadoControl: aplicadoA('control', corte),
  devuelto: devuelto(corte),
  ...aLoDevuelto(corte),
  fechaDeBaja,
  estado: cobros.estado,
  motivoDeBaja: sql<string | null>`coalesce(${cobros.motivoDeAnulacion}, ${cobros.motivoDeRechazo})`,
  clienteId: cobros.clienteId,
  clienteNombre: terceros.nombreMostrar,
  nit: terceros.nit,
});

/** Con fecha en el período, o anulados o rechazados dentro de él; los saldos iniciales no son dinero cobrado. */
const condiciones = ({ desde, hasta, clienteId }: FiltroDeCobrosRealizados) => [
  notInArray(cobros.forma, ['saldo_inicial', 'compensacion']),
  lte(cobros.fecha, hasta),
  or(gte(cobros.fecha, desde), between(fechaDeBaja, desde, hasta)),
  clienteId ? eq(cobros.clienteId, clienteId) : undefined,
];

type Fila = Awaited<ReturnType<typeof leer>>[number];

const leer = (filtro: FiltroDeCobrosRealizados) =>
  transaccionEnCurso()
    .select(columnas(diaDeMedida(filtro.hasta)))
    .from(cobros)
    .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .leftJoin(movimientos, eq(movimientos.id, cobros.movimientoId))
    .leftJoin(cuentasBancarias, eq(cuentasBancarias.id, movimientos.cuentaBancariaId))
    .where(and(...condiciones(filtro)))
    .orderBy(asc(cobros.fecha), asc(cobros.anioDeNumero), asc(cobros.numero));

function aCobro({ monto, retenido: r, aplicadoFormal, aplicadoControl, devuelto: d, ...fila }: Fila): CobroDelPeriodo {
  const { devueltoDeChequesFormal, devueltoDeChequesControl, ...resto } = fila;
  return {
    ...resto,
    montoCentavos: aCentavos(monto),
    retenidoCentavos: aCentavos(r),
    aplicadoFormalCentavos: aCentavos(aplicadoFormal),
    aplicadoControlCentavos: aCentavos(aplicadoControl),
    devueltoCentavos: aCentavos(d),
    devueltoDeChequesFormalCentavos: aCentavos(devueltoDeChequesFormal),
    devueltoDeChequesControlCentavos: aCentavos(devueltoDeChequesControl),
  };
}

/** Los filtros de forma, medio y cuenta los aplica el dominio, para decir cuánto dejan fuera. */
export const cobrosDelPeriodo = async (filtro: FiltroDeCobrosRealizados): Promise<CobroDelPeriodo[]> =>
  (await leer(filtro)).map(aCobro);
