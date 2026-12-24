import { sql, type SQL } from 'drizzle-orm';
import { etiquetaDelDocumento } from './etiqueta-del-documento.sql.js';
import { claseSegunTipo } from './clase-del-documento.sql.js';
import { diaDeBajaDelAjuste, diaDeGuatemala } from './saldos.sql.js';

/**
 * Los pares de renglones del estado de cuenta que pasan dinero de una clase a otra: cuando un recibo o una nota paga un
 * documento de la otra clase (cruce) o cuando lo pagado de un comprobante se traslada a su factura. Cada par existe
 * mientras la aplicación cuenta en el saldo (las condiciones de `saldos.sql.ts`): desde la fecha de la aplicación o la de
 * entrada del documento a la cartera, lo posterior, hasta que se quita, se anula o rechaza el recibo, o el documento deja de contar.
 */

export const CLASE_DEL_DOCUMENTO = (alias: string) => claseSegunTipo(`${alias}.tipo`);
export const CLASE_DEL_RECIBO = `case c.clase_de_recibo when 'pago_de_control' then 'control' else 'formal' end`;
export const ETIQUETA = etiquetaDelDocumento;
/** Desde qué día cuenta el documento en la cartera, como en `saldos.sql.ts`: el de su ingreso o el de su emisión. */
export const DIA_DE_ENTRADA = (alias: string) => `coalesce(${alias}.ingresado_el, ${alias}.fecha_emision)`;
export const RECIBO = 'coalesce(c.numero_impreso, c.numero::text)';

const BAJA_DEL_CARGO = `case d.estado when 'anulado' then ${diaDeGuatemala('d.anulado_en')}
  when 'sustituido' then d.sustituido_el end`;
const BAJA_QUITADA = `case when not a.vigente then ${diaDeGuatemala('a.actualizado_en')} end`;

/** El comprobante del que viene una aplicación o un ajuste trasladados. */
const DEL_COMPROBANTE = (origen: string) => `', del comprobante ' || ${ETIQUETA(origen)}`;

const aplicacionesDeCobros = (clienteId: string): SQL => sql`
  select a.id, case when a.trasladada_de_id is null then 'cruce' else 'traslado' end as concepto,
    case when a.trasladada_de_id is null
      then concat_ws(' · ', concat_ws('/', x.numero, nullif(x.anio_de_numero, 0)), 'recibo ' || ${sql.raw(RECIBO)}, ${sql.raw(ETIQUETA('d'))})
      else 'recibo ' || ${sql.raw(RECIBO)} || ${sql.raw(DEL_COMPROBANTE('o'))} end as documento,
    ${sql.raw(CLASE_DEL_RECIBO)} as origen, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))} as destino, a.monto,
    greatest(a.fecha, ${sql.raw(DIA_DE_ENTRADA('d'))}) as inicio,
    least(${sql.raw(BAJA_QUITADA)}, c.fecha_de_anulacion, c.fecha_de_rechazo, ${sql.raw(BAJA_DEL_CARGO)}) as fin
  from cuentas_por_cobrar.aplicaciones_de_cobros a
  join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
  join cuentas_por_cobrar.documentos d on d.id = a.cargo_id
  left join cuentas_por_cobrar.cruces_de_saldo x on x.id = a.cruce_id
  left join cuentas_por_cobrar.aplicaciones_de_cobros t on t.id = a.trasladada_de_id
  left join cuentas_por_cobrar.documentos o on o.id = t.cargo_id
  where c.cliente_id = ${clienteId}`;

const aplicacionesDeAbonos = (clienteId: string): SQL => sql`
  select a.id, case when a.trasladada_de_id is null then 'cruce' else 'traslado' end,
    'nota ' || ${sql.raw(ETIQUETA('n'))} || case when a.trasladada_de_id is null
      then ' · ' || ${sql.raw(ETIQUETA('d'))} else ${sql.raw(DEL_COMPROBANTE('o'))} end,
    ${sql.raw(CLASE_DEL_DOCUMENTO('n'))}, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))}, a.monto,
    greatest(a.fecha, ${sql.raw(DIA_DE_ENTRADA('d'))}),
    least(${sql.raw(BAJA_QUITADA)}, ${sql.raw(BAJA_DEL_CARGO)})
  from cuentas_por_cobrar.aplicaciones_de_abonos a
  join cuentas_por_cobrar.documentos n on n.id = a.abono_id
  join cuentas_por_cobrar.documentos d on d.id = a.cargo_id
  left join cuentas_por_cobrar.aplicaciones_de_abonos t on t.id = a.trasladada_de_id
  left join cuentas_por_cobrar.documentos o on o.id = t.cargo_id
  where n.cliente_id = ${clienteId}`;

/** La diferencia menor trasladada es de control desde su fecha y pasa a formal el día de la factura. */
const ajustesTrasladados = (clienteId: string): SQL => sql`
  select j.id, 'traslado', 'diferencia menor' || ${sql.raw(DEL_COMPROBANTE('o'))},
    ${sql.raw(CLASE_DEL_DOCUMENTO('o'))}, ${sql.raw(CLASE_DEL_DOCUMENTO('d'))}, j.monto,
    greatest(j.fecha, ${sql.raw(DIA_DE_ENTRADA('d'))}),
    least(case j.estado when 'anulado' then ${sql.raw(diaDeBajaDelAjuste('j', 'c'))} end, ${sql.raw(BAJA_DEL_CARGO)})
  from cuentas_por_cobrar.ajustes_de_saldo j
  left join cuentas_por_cobrar.cobros c on c.id = j.cobro_id
  join cuentas_por_cobrar.documentos d on d.id = j.documento_id
  join cuentas_por_cobrar.ajustes_de_saldo t on t.id = j.trasladado_de_id
  join cuentas_por_cobrar.documentos o on o.id = t.documento_id
  where d.cliente_id = ${clienteId}`;

/**
 * Dos hechos por aplicación entre clases: uno sube el saldo de la clase de donde sale el dinero y otro baja el de la
 * clase adonde entra. Con las mismas columnas que los demás hechos del estado de cuenta.
 */
export const paresEntreClases = (clienteId: string): SQL => sql`
  select v.signo || p.id, p.inicio, p.concepto, p.documento, v.clase, v.monto,
    case when p.fin is not null then greatest(p.fin, p.inicio) end
  from (${aplicacionesDeCobros(clienteId)}
    union all ${aplicacionesDeAbonos(clienteId)}
    union all ${ajustesTrasladados(clienteId)}) p
  cross join lateral (values ('+', p.origen, p.monto), ('-', p.destino, -p.monto)) v(signo, clase, monto)
  where p.origen <> p.destino`;
