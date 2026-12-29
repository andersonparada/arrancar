import { and, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  CobroDadoDeBaja,
  DocumentoAlCorte,
  ReciboAlCorte,
} from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { claseSegunTipo, TIPO_DEL_DOCUMENTO } from './clase-del-documento.sql.js';
import { etiquetaDelDocumento } from './etiqueta-del-documento.sql.js';
import { cobros } from './cobros.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { documentoCuentaAlCorte, saldoSql, vigenteAlCorte } from './saldos.sql.js';
import { cobroContabaAl } from './vigencia-al-corte.sql.js';

const claseDelDocumento = sql<'formal' | 'control'>`${sql.raw(claseSegunTipo(TIPO_DEL_DOCUMENTO))}`;

/**
 * El día del último dinero que el cliente entregó y que abonó a este cargo, contando lo que valía al corte. Cuenta la
 * fecha del recibo y no la de aplicarlo o cruzarlo; la cuenta de apertura es una corrección de la empresa (§6.5) y
 * en una compensación no entrega dinero.
 */
const ultimoAbono = (corte: string) => sql<string | null>`(
  select max(c.fecha)::text from cuentas_por_cobrar.aplicaciones_de_cobros a
  join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
  where a.cargo_id = ${documentos.id} and c.forma not in ('cuenta_de_apertura', 'compensacion')
    and ${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha', baja: 'c.fecha_de_rechazo, c.fecha_de_anulacion' }, corte)})`;

/** Los recibos que cuentan en el cargo al corte y se anularon o rechazaron después: explican un cobro de más. */
const dadosDeBajaDespues = (corte: string) => sql<CobroDadoDeBaja[]>`coalesce((
  select json_agg(json_build_object('numero', coalesce(c.numero_impreso, c.numero::text),
    'fechaDeBaja', coalesce(c.fecha_de_anulacion, c.fecha_de_rechazo)) order by c.fecha, c.numero)
  from cuentas_por_cobrar.aplicaciones_de_cobros a
  join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
  where a.cargo_id = ${documentos.id} and c.estado <> 'vigente'
    and ${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha', baja: 'c.fecha_de_rechazo, c.fecha_de_anulacion' }, corte)}),
  '[]'::json)`;

const columnasDeDocumento = (corte: string) => ({
  id: documentos.id,
  lado: documentos.clase,
  clase: claseDelDocumento,
  origen: documentos.origen,
  tipo: documentos.tipo,
  numero: sql<string>`${sql.raw(etiquetaDelDocumento('cuentas_por_cobrar.documentos'))}`,
  fechaEmision: documentos.fechaEmision,
  vencimiento: documentos.vencimiento,
  total: documentos.total,
  saldo: sql<string>`(${saldoSql(corte)})::text`,
  ultimoAbono: ultimoAbono(corte),
  cobrosDadosDeBajaDespues: dadosDeBajaDespues(corte),
  contrasenaDelCliente: documentos.contrasenaDelCliente,
  fechaDeContrasena: documentos.fechaDeContrasena,
  fechaProbableDePago: documentos.fechaProbableDePago,
  clienteId: documentos.clienteId,
  clienteNombre: terceros.nombreMostrar,
  nit: terceros.nit,
});

/** Los cargos y las notas con saldo distinto de cero al corte (las piezas de saldo son las de `saldos.sql.ts`). */
export async function documentosConSaldoAl(corte: string, clienteId?: string): Promise<DocumentoAlCorte[]> {
  const filas = await transaccionEnCurso()
    .select(columnasDeDocumento(corte))
    .from(documentos)
    .innerJoin(clientes, eq(clientes.id, documentos.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .where(
      and(
        documentoCuentaAlCorte(corte),
        sql`${saldoSql(corte)} <> 0`,
        clienteId ? eq(documentos.clienteId, clienteId) : undefined,
      ),
    );
  return filas.map(({ total, saldo, origen, ...fila }) => ({
    ...fila,
    esSaldoInicial: origen === 'saldo_inicial',
    totalCentavos: aCentavos(total),
    saldoCentavos: aCentavos(saldo),
  }));
}

/**
 * Lo aplicado del recibo a cargos que existían al corte. Al trasladar una deuda a una factura quedan dos aplicaciones;
 * solo cuenta la del cargo vivo en ese corte (§6.4).
 */
const aplicadoAl = (corte: string) => sql`coalesce((
  select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
  join ${documentos} on ${documentos.id} = a.cargo_id
  where a.cobro_id = ${cobros.id} and ${documentoCuentaAlCorte(corte)}
    and ${vigenteAlCorte({ alias: 'a', fecha: 'a.fecha' }, corte)}), 0)`;

const devueltoAl = (corte: string) => sql`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = ${cobros.id} and d.fecha <= ${corte}::date
    and (d.estado = 'vigente' or (d.anulado_en at time zone 'America/Guatemala')::date > ${corte}::date)), 0)`;

const libreAl = (corte: string) => sql`(${cobros.monto} - ${aplicadoAl(corte)} - ${devueltoAl(corte)})`;

/** Los recibos que contaban al corte y tenían dinero sin aplicar ni devolver. */
export async function recibosConSaldoAl(corte: string, clienteId?: string): Promise<ReciboAlCorte[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: cobros.id,
      clase: sql<
        'formal' | 'control'
      >`case ${cobros.claseDeRecibo} when 'pago_de_control' then 'control' else 'formal' end`,
      numero: sql<string>`coalesce(${cobros.numeroImpreso}, ${cobros.numero}::text)`,
      fecha: cobros.fecha,
      saldo: sql<string>`${libreAl(corte)}::text`,
      esAnticipo: sql<boolean>`${cobros.naturalezaDeAnticipo} is not null`,
      clienteId: cobros.clienteId,
      clienteNombre: terceros.nombreMostrar,
      nit: terceros.nit,
    })
    .from(cobros)
    .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .where(
      and(cobroContabaAl(corte), sql`${libreAl(corte)} <> 0`, clienteId ? eq(cobros.clienteId, clienteId) : undefined),
    );
  return filas.map(({ saldo, ...fila }) => ({ ...fila, saldoCentavos: aCentavos(saldo) }));
}
