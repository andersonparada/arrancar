import { and, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { AnticipoDeServicio } from '../../dominio/reportes-de-cartera/anticipos-sin-factura.js';
import {
  condicionConFactura,
  condicionDeDevolucion,
  condicionSinFactura,
  TIPO_DEL_DOCUMENTO,
} from './clase-del-documento.sql.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

/** Qué cargos cuenta cada suma: lo devuelto de un cheque no es una venta y no liquida el anticipo. */
const CONDICIONES = {
  formal: condicionConFactura(TIPO_DEL_DOCUMENTO),
  control: `${condicionSinFactura(TIPO_DEL_DOCUMENTO)} and not ${condicionDeDevolucion(TIPO_DEL_DOCUMENTO)}`,
};

/** Lo aplicado hoy a cargos con factura o a los que no la tienen (ventas de control y «Otro cargo»). */
const aplicadoA = (condicion: keyof typeof CONDICIONES) => sql<string>`coalesce((
  select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
  join ${documentos} on ${documentos.id} = a.cargo_id
  where a.cobro_id = ${cobros.id} and a.vigente and ${documentos.estado} = 'vigente'
    and ${sql.raw(CONDICIONES[condicion])}), 0)::text`;

const devuelto = sql<string>`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = ${cobros.id} and d.estado = 'vigente'), 0)::text`;

const columnas = {
  id: cobros.id,
  recibo: sql<string>`coalesce(${cobros.numeroImpreso}, ${cobros.numero}::text)`,
  clase: sql<
    'formal' | 'control'
  >`case ${cobros.claseDeRecibo} when 'pago_de_control' then 'control' else 'formal' end`,
  fechaDelCobro: cobros.fecha,
  contrato: cobros.referenciaDeContrato,
  fechaPactada: sql<string>`${cobros.fechaPactadaDePrestacion}::text`,
  monto: cobros.monto,
  facturado: aplicadoA('formal'),
  conControl: aplicadoA('control'),
  devuelto,
  reciboDeAnticipo: sql<
    string | null
  >`nullif(concat_ws('-', ${cobros.serieDeAnticipo}, ${cobros.numeroDeAnticipo}), '')`,
  clienteId: cobros.clienteId,
  clienteNombre: terceros.nombreMostrar,
  nit: terceros.nit,
};

/** Los anticipos de servicio vigentes, con lo que se hizo con su dinero. La seguridad por empresa (RLS) limita. */
export async function anticiposDeServicio(): Promise<AnticipoDeServicio[]> {
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(cobros)
    .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .where(and(eq(cobros.estado, 'vigente'), eq(cobros.naturalezaDeAnticipo, 'servicio')));
  return filas.map(({ monto, facturado, conControl, devuelto: d, ...fila }) => ({
    ...fila,
    montoCentavos: aCentavos(monto),
    facturadoCentavos: aCentavos(facturado),
    conControlCentavos: aCentavos(conControl),
    devueltoCentavos: aCentavos(d),
  }));
}
