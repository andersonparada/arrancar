import { sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteAVariacion, InsumoAfectado, RecalculosDeInsumos } from '../../aplicacion/puertos/aplicaciones.js';

type FilaAfectada = {
  movimiento_id: string;
  articulo_id: string;
  aplicacion_id: string;
  ciclo_id: string;
  localidad_id: string;
  cultivo_id: string;
  clase_de_ciclo: string;
};

export type FilaDeAjuste = {
  ajuste_id: string;
  division_id: string;
  ciclo_de_origen_id: string;
  ciclo_nuevo_id: string;
  localidad_id: string;
  fecha: string;
  centavos: string;
  tratamiento: 'a_variacion' | 'desde_variacion';
  cultivo_de_origen_id: string;
  clase_de_origen: string;
  cultivo_nuevo_id: string;
  clase_nueva: string;
  destino_nuevo_id: string | null;
};

export const aAjuste = (fila: FilaDeAjuste): AjusteAVariacion => ({
  ajusteId: fila.ajuste_id,
  divisionId: fila.division_id,
  tratamiento: fila.tratamiento,
  cicloDeOrigenId: fila.ciclo_de_origen_id,
  cultivoDeOrigenId: fila.cultivo_de_origen_id,
  claseDeOrigen: fila.clase_de_origen,
  cicloNuevoId: fila.ciclo_nuevo_id,
  cultivoNuevoId: fila.cultivo_nuevo_id,
  claseNueva: fila.clase_nueva,
  destinoNuevoId: fila.destino_nuevo_id,
  localidadId: fila.localidad_id,
  fecha: fila.fecha,
  montoCentavos: Number(fila.centavos),
});

const aInsumoAfectado = (fila: FilaAfectada): InsumoAfectado => ({
  movimientoId: fila.movimiento_id,
  articuloId: fila.articulo_id,
  aplicacionId: fila.aplicacion_id,
  cicloId: fila.ciclo_id,
  localidadId: fila.localidad_id,
  cultivoId: fila.cultivo_id,
  claseDeCiclo: fila.clase_de_ciclo,
});

/**
 * Lee y escribe el recálculo de los insumos aplicados por funciones `security definer` acotadas a la empresa de la
 * transacción: quien registra la compra con fecha anterior puede no ver la localidad del ciclo, y con la RLS de las
 * tablas no vería nada (S-1, `diseno-cultivos.md` §5.17).
 */
export class RecalculosDeInsumosDrizzle implements RecalculosDeInsumos {
  async aplicacionesDe(movimientoIds: readonly string[]): Promise<InsumoAfectado[]> {
    if (movimientoIds.length === 0) return [];
    const ids = sql.join(
      movimientoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const resultado = await transaccionEnCurso().execute<FilaAfectada>(
      sql`select movimiento_id, articulo_id, aplicacion_id, ciclo_id, localidad_id, cultivo_id, clase_de_ciclo
            from cultivos.aplicaciones_de_movimientos(array[${ids}]::uuid[])`,
    );
    return resultado.rows.map(aInsumoAfectado);
  }

  async registrar(entrada: {
    aplicacionId: string;
    movimientoId: string;
    eventoId: string;
    fecha: string;
    diferenciaCentavos: number;
  }): Promise<'al_ciclo' | 'a_variacion' | null> {
    const { aplicacionId, movimientoId, eventoId, fecha, diferenciaCentavos } = entrada;
    const resultado = await transaccionEnCurso().execute<{ resultado: string }>(
      sql`select cultivos.registrar_recalculo_de_insumo(
            ${aplicacionId}::uuid, ${movimientoId}::uuid, ${eventoId}::uuid, ${fecha}::date,
            ${deCentavos(diferenciaCentavos)}::numeric) as resultado`,
    );
    const tratamiento = resultado.rows[0]?.resultado;
    return tratamiento === 'al_ciclo' || tratamiento === 'a_variacion' ? tratamiento : null;
  }

  async ajustesAVariacion(movimientoId: string, eventoId: string): Promise<AjusteAVariacion[]> {
    const resultado = await transaccionEnCurso().execute<FilaDeAjuste>(
      sql`select ajuste_id, division_id, ciclo_de_origen_id, ciclo_nuevo_id, localidad_id, fecha::text as fecha,
                 (monto * 100)::bigint::text as centavos, tratamiento, cultivo_de_origen_id, clase_de_origen,
                 cultivo_nuevo_id, clase_nueva, destino_nuevo_id
            from cultivos.ajustes_a_variacion_del_recalculo(${movimientoId}::uuid, ${eventoId}::uuid)`,
    );
    return resultado.rows.map(aAjuste);
  }
}
