import { sql } from 'drizzle-orm';
import type { FiltroDeVentas } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { VencidoLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { filasDe, nombreDeUsuario } from './comunes.sql.js';
import { FILTROS_DE_VENTA, NUMERO_DE_VENTA } from './ventas.consulta.js';

const usuarioDelRastro = (campo: string) => nombreDeUsuario(`(a.anterior #>> '{loteVencido,${campo}}')::uuid`);

/**
 * Lo vencido que salió autorizado al vender, al entregar o desde «Por descargar», tal como lo dejó `auditarVencidos` en
 * la auditoría de la venta. La salida lleva la fecha de entrega; la seguridad de la venta aplica el alcance por caja.
 */
export async function vencidosAutorizados(filtro: FiltroDeVentas): Promise<VencidoLeido[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select v.fecha_de_entrega::text as fecha, ${NUMERO_DE_VENTA} as numero, v.clase, c.nombre as caja,
           r.lote ->> 'producto' as producto, r.lote ->> 'codigo' as lote, r.lote ->> 'cantidad' as cantidad,
           r.lote ->> 'unidad' as unidad, a.motivo, ${usuarioDelRastro('vendidoPor')} as vendedor,
           ${usuarioDelRastro('autorizadoPor')} as "autorizadoPor"
      from cuentas_por_cobrar.ventas v
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
      join core.auditoria a on a.registro_id = v.id::text and a.recurso = 'cuentas-por-cobrar.ventas'
        and a.accion = 'ajustar' and a.anterior ? 'loteVencido'
     cross join lateral jsonb_array_elements(a.anterior -> 'loteVencido' -> 'lotes') as r(lote)
     where v.fecha_de_entrega between ${filtro.desde}::date and ${filtro.hasta}::date ${FILTROS_DE_VENTA(filtro)}
     order by v.fecha_de_entrega, v.anio_de_numero, v.numero, a.creado_en`);
  return filas as unknown as VencidoLeido[];
}
