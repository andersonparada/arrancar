import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';
import { enTandas } from './en-tandas.js';

type Fila = {
  movimiento_id: string;
  documento_id: string;
  clase: string;
  fecha: string;
  tipo_de_inventario: TipoDeInventario;
  destino: string | null;
  causa: string | null;
  con_soporte: boolean | null;
  concepto_de_gasto_id: string | null;
  localidad_id: string | null;
  departamento_id: string | null;
  activo_fijo_id: string | null;
  modulo_de_origen: string | null;
  vigente: boolean;
  uso_de_la_obra: DestinoDeMovimiento['usoDeLaObra'];
};

const aDestino = (f: Fila): DestinoDeMovimiento => ({
  movimientoId: f.movimiento_id,
  documentoId: f.documento_id,
  clase: f.clase,
  fecha: f.fecha,
  tipoDeInventario: f.tipo_de_inventario,
  destino: f.destino,
  causa: f.causa,
  conSoporte: f.con_soporte,
  conceptoDeGastoId: f.concepto_de_gasto_id,
  localidadId: f.localidad_id,
  departamentoId: f.departamento_id,
  activoFijoId: f.activo_fijo_id,
  moduloDeOrigen: f.modulo_de_origen,
  vigente: f.vigente,
  usoDeLaObra: f.uso_de_la_obra,
});

/** Por la función `inventarios.destinos_de_movimientos`: también las bodegas que el usuario no ve. */
export async function destinosDeMovimientos(ids: readonly string[]): Promise<DestinoDeMovimiento[]> {
  const destinos: DestinoDeMovimiento[] = [];
  for (const tanda of enTandas([...new Set(ids)])) {
    const lista = sql.join(
      tanda.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select movimiento_id, documento_id, clase, fecha::text as fecha, tipo_de_inventario, destino, causa, con_soporte,
             concepto_de_gasto_id, localidad_id, departamento_id, activo_fijo_id, modulo_de_origen, vigente,
             uso_de_la_obra
        from inventarios.destinos_de_movimientos(array[${lista}])`);
    destinos.push(...rows.map(aDestino));
  }
  return destinos;
}
