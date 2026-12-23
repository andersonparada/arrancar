import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteAVariacion,
  AjusteDeRecalculo,
  PedidoDeRecalculos,
  RecalculoHecho,
  RecalculoPorRegistrar,
  RecalculosDeInsumos,
} from '../../aplicacion/puertos/aplicaciones.js';

type FilaPorRegistrar = {
  movimiento_id: string;
  articulo_id: string;
  aplicacion_id: string;
  ciclo_id: string;
  localidad_id: string;
  cultivo_id: string;
  clase_de_ciclo: string;
  documento_de_costo_id: string | null;
  fecha: string;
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

const aPorRegistrar = (fila: FilaPorRegistrar): RecalculoPorRegistrar => ({
  movimientoId: fila.movimiento_id,
  articuloId: fila.articulo_id,
  aplicacionId: fila.aplicacion_id,
  cicloId: fila.ciclo_id,
  localidadId: fila.localidad_id,
  cultivoId: fila.cultivo_id,
  claseDeCiclo: fila.clase_de_ciclo,
  documentoDeCostoId: fila.documento_de_costo_id,
  fecha: fila.fecha,
});

const listaDeIds = (ids: readonly string[]): SQL =>
  sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;

/**
 * Lee y escribe el recálculo de los insumos aplicados por funciones `security definer` acotadas a la empresa de la
 * transacción: quien registra la compra con fecha anterior puede no ver la localidad del ciclo, y con la RLS de las
 * tablas no vería nada (S-1, `diseno-cultivos.md` §5.17).
 */
export class RecalculosDeInsumosDrizzle implements RecalculosDeInsumos {
  async porRegistrar({ movimientos, documentos }: PedidoDeRecalculos): Promise<RecalculoPorRegistrar[]> {
    const resultado = await transaccionEnCurso().execute<FilaPorRegistrar>(
      sql`select movimiento_id, articulo_id, aplicacion_id, ciclo_id, localidad_id, cultivo_id, clase_de_ciclo,
                 documento_de_costo_id, fecha::text as fecha
            from cultivos.recalculos_por_registrar(${listaDeIds(movimientos)}, ${listaDeIds(documentos)})`,
    );
    return resultado.rows.map(aPorRegistrar);
  }

  async registrar(entrada: {
    movimientoId: string;
    documentoDeCostoId: string | null;
    eventoId: string | null;
    fecha: string;
  }): Promise<RecalculoHecho | null> {
    const { movimientoId, documentoDeCostoId, eventoId, fecha } = entrada;
    const resultado = await transaccionEnCurso().execute<{
      recalculo_id: string;
      tratamiento: RecalculoHecho['tratamiento'];
      diferencia: string;
    }>(
      sql`select recalculo_id, tratamiento, diferencia::text as diferencia
            from cultivos.registrar_recalculo_de_insumo(
              ${movimientoId}::uuid, ${documentoDeCostoId}::uuid, ${eventoId}::uuid, ${fecha}::date)`,
    );
    const fila = resultado.rows[0];
    if (!fila) return null;
    return {
      recalculoId: fila.recalculo_id,
      tratamiento: fila.tratamiento,
      diferenciaCentavos: aCentavos(fila.diferencia),
    };
  }

  async ajustesDe(recalculoIds: readonly string[]): Promise<AjusteDeRecalculo[]> {
    const resultado = await transaccionEnCurso().execute<FilaDeAjuste & { recalculo_id: string }>(
      sql`select recalculo_id, ajuste_id, division_id, ciclo_de_origen_id, ciclo_nuevo_id, localidad_id,
                 fecha::text as fecha, (monto * 100)::bigint::text as centavos, tratamiento, cultivo_de_origen_id,
                 clase_de_origen, cultivo_nuevo_id, clase_nueva, destino_nuevo_id
            from cultivos.ajustes_de_recalculos(${listaDeIds(recalculoIds)})`,
    );
    return resultado.rows.map((fila) => ({ recalculoId: fila.recalculo_id, ...aAjuste(fila) }));
  }
}
