import { sql } from 'drizzle-orm';
import type { Rango } from '../../../dominio/reportes-de-cartera/rango.js';
import type { DocumentoPorVentaAnuladaLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { diaDeGuatemala, filasDe, nombreDeUsuario } from './comunes.sql.js';
import { NUMERO_DE_VENTA } from './ventas.consulta.js';

const CLASES = sql`('ajuste', 'salida_especial')`;

/** Los ajustes y salidas especiales de una venta anulada que luego se anularon en Inventarios (VCJ-4j). */
export function documentosPorVentaAnulada({ desde, hasta }: Rango): Promise<DocumentoPorVentaAnuladaLeido[]> {
  return filasDe<Record<string, unknown>>(sql`
    select ${NUMERO_DE_VENTA} as "numeroDeVenta", v.fecha_de_anulacion::text as "fechaDeAnulacionDeLaVenta",
           coalesce(a.numero, d.numero)::text as documento, d.clase,
           ${diaDeGuatemala('d.anulado_en')}::text as "fechaDeAnulacion", d.motivo_de_anulacion as motivo,
           ${nombreDeUsuario('d.anulado_por')} as "anuladoPor",
           exists (select 1 from inventarios.documentos o where o.modulo_de_origen = 'cuentas-por-cobrar'
             and o.documento_de_origen_id = v.id and o.clase in ${CLASES} and o.estado = 'vigente') as "seRegistroOtro"
      from inventarios.documentos d
      join cuentas_por_cobrar.ventas v on v.id = d.documento_de_origen_id
      left join inventarios.ajustes a on a.id = d.ajuste_id
     where d.modulo_de_origen = 'cuentas-por-cobrar' and d.clase in ${CLASES} and d.estado <> 'vigente'
       and ${diaDeGuatemala('d.anulado_en')} between ${desde}::date and ${hasta}::date
     order by d.anulado_en`) as unknown as Promise<DocumentoPorVentaAnuladaLeido[]>;
}
