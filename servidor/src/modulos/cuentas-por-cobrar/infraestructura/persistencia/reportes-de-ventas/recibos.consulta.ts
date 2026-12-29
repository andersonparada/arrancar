import { sql } from 'drizzle-orm';
import type { Rango } from '../../../dominio/reportes-de-cartera/rango.js';
import type { AbonoFueraDeOrdenLeido, CobroAnuladoLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { documentosDeCartera as documentos } from '../documentos-de-cartera.tablas.js';
import { etiquetaDelDocumento } from '../etiqueta-del-documento.sql.js';
import { documentoCuentaAlCorte, saldoSql } from '../saldos.sql.js';
import { centavos, filasDe, nombreDeUsuario, numeroDe } from './comunes.sql.js';

const CLIENTE = (id: string) =>
  sql.raw(`(select t.nombre_mostrar from terceros.clientes k join terceros.terceros t on t.id = k.tercero_id
    where k.id = ${id})`);

export async function cobrosAnulados({ desde, hasta }: Rango): Promise<CobroAnuladoLeido[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select c.fecha_de_anulacion::text as "fechaDeAnulacion", c.fecha::text as fecha,
           coalesce(c.numero_impreso, ${numeroDe('c')}) as numero, ${CLIENTE('c.cliente_id')} as cliente, c.forma,
           c.monto::text as monto, c.motivo_de_anulacion as motivo,
           ${nombreDeUsuario('c.creado_por')} as "registradoPor", ${nombreDeUsuario('c.anulado_por')} as "anuladoPor",
           ${nombreDeUsuario('cuentas_por_cobrar.autorizadora_de_operacion(c.autorizacion_de_anulacion_id)')}
             as "autorizadoPor"
      from cuentas_por_cobrar.cobros c
     where c.fecha_de_anulacion between ${desde}::date and ${hasta}::date and c.forma <> 'compensacion'
     order by c.fecha_de_anulacion, c.anio_de_numero, c.numero`);
  return filas.map(({ monto, ...fila }) => ({
    ...(fila as unknown as CobroAnuladoLeido),
    montoCentavos: centavos(monto),
  }));
}

/* Una compensación no es un recibo de dinero: no sale en ninguno de los dos reportes de recibos. */

/** El documento más viejo del mismo cliente que el día del abono todavía se debía. */
const MAS_VIEJO = sql`(select ${documentos.id} from ${documentos}
  where ${documentos.clienteId} = o.cliente_id and ${documentos.clase} = 'cargo'
    and ${documentos.fechaEmision} < o.fecha_emision and ${documentoCuentaAlCorte(sql.raw('ap.fecha'))}
    and ${saldoSql(sql.raw('ap.fecha'))} > 0
  order by ${documentos.fechaEmision} limit 1)`;

const DOCUMENTO = (alias: string) => sql.raw(etiquetaDelDocumento(alias));

/** Los abonos de recibos vigentes aplicados a un documento habiendo otro más viejo sin pagar (§6.3, S-08). */
export async function abonosFueraDeOrden({ desde, hasta }: Rango): Promise<AbonoFueraDeOrdenLeido[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ap.fecha::text as fecha, coalesce(c.numero_impreso, ${numeroDe('c')}) as recibo,
           ${CLIENTE('o.cliente_id')} as cliente, ${DOCUMENTO('o')} as documento,
           o.fecha_emision::text as "emisionDelDocumento", ${DOCUMENTO('v')} as "documentoMasViejo",
           v.fecha_emision::text as "emisionDelMasViejo", ap.monto::text as monto,
           ${nombreDeUsuario('ap.creado_por')} as "registradoPor"
      from cuentas_por_cobrar.aplicaciones_de_cobros ap
      join cuentas_por_cobrar.cobros c on c.id = ap.cobro_id and c.estado = 'vigente' and c.forma <> 'compensacion'
      join cuentas_por_cobrar.documentos o on o.id = ap.cargo_id
      join cuentas_por_cobrar.documentos v on v.id = ${MAS_VIEJO}
     where ap.vigente and ap.trasladada_de_id is null and ap.fecha between ${desde}::date and ${hasta}::date
     order by ap.fecha, ap.creado_en`);
  return filas.map(({ monto, ...fila }) => ({
    ...(fila as unknown as AbonoFueraDeOrdenLeido),
    montoCentavos: centavos(monto),
  }));
}
