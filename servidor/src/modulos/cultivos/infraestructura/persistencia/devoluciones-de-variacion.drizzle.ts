import { eq, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteDevuelto,
  Devolucion,
  DevolucionesDeVariacion,
  PendienteDeVariacion,
  RecalculoDevuelto,
} from '../../aplicacion/puertos/devoluciones-de-variacion.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { aAjuste, type FilaDeAjuste } from './recalculos-de-insumos.drizzle.js';
import { recalculosDeInsumos } from './recalculos-de-insumos.tablas.js';

type FilaPendiente = {
  clase: PendienteDeVariacion['clase'];
  ajuste_id: string | null;
  recalculo_id: string | null;
  division_id: string | null;
  fecha: string;
};

type FilaDevuelta = FilaDeAjuste & { articulo_id: string };

const COLUMNAS_DE_AJUSTE = sql.raw(
  `ajuste_id, division_id, ciclo_de_origen_id, ciclo_nuevo_id, localidad_id, fecha::text as fecha,
   (monto * 100)::bigint::text as centavos, tratamiento, cultivo_de_origen_id, clase_de_origen,
   cultivo_nuevo_id, clase_nueva, destino_nuevo_id, articulo_id`,
);

function aPendiente({ clase, ajuste_id, recalculo_id, division_id, fecha }: FilaPendiente): PendienteDeVariacion {
  if (clase === 'ajuste_de_division') return { clase, ajusteId: ajuste_id!, fecha };
  if (clase === 'recalculo_propio') return { clase, recalculoId: recalculo_id!, fecha };
  return { clase, divisionId: division_id!, recalculoId: recalculo_id!, fecha };
}

const aDevuelto = (fila: FilaDevuelta): AjusteDevuelto => ({ ...aAjuste(fila), articuloId: fila.articulo_id });

/** La fila `desde_variacion` nueva, con la RLS del operador: la localidad del ciclo se ve. */
async function recalculoDevuelto(id: string): Promise<RecalculoDevuelto> {
  const [fila] = await transaccionEnCurso()
    .select({ recalculo: recalculosDeInsumos, cicloId: ciclos.id, cultivoId: ciclos.cultivoId, clase: ciclos.clase })
    .from(recalculosDeInsumos)
    .innerJoin(aplicaciones, eq(recalculosDeInsumos.aplicacionId, aplicaciones.id))
    .innerJoin(ciclos, eq(aplicaciones.cicloId, ciclos.id))
    .where(eq(recalculosDeInsumos.id, id));
  const { recalculo, cicloId, cultivoId, clase } = fila!;
  const { aplicacionId, movimientoId, articuloId, localidadId, documentoDeCostoId, fecha } = recalculo;
  return {
    ...{ recalculoId: id, restituyeAId: recalculo.restituyeAId!, cicloId, cultivoId, claseDeCiclo: clase },
    ...{ aplicacionId, movimientoId, articuloId, localidadId, documentoDeCostoId, fecha },
    montoCentavos: aCentavos(recalculo.diferencia),
  };
}

/**
 * Todo pasa por funciones `security definer`, acotadas a la empresa de la transacción: la aplicación no escribe los
 * ajustes ni los recálculos.
 */
export class DevolucionesDeVariacionDrizzle implements DevolucionesDeVariacion {
  async pendientesDe(cicloId: string): Promise<PendienteDeVariacion[]> {
    const resultado = await transaccionEnCurso().execute<FilaPendiente>(
      sql`select clase, ajuste_id, recalculo_id, division_id, fecha::text as fecha
            from cultivos.variacion_pendiente_del_ciclo(${cicloId}::uuid)`,
    );
    return resultado.rows.map(aPendiente);
  }

  devolver(pendiente: PendienteDeVariacion, fecha: string): Promise<Devolucion> {
    if (pendiente.clase === 'recalculo_propio') return this.devolverRecalculo(pendiente.recalculoId, fecha);
    if (pendiente.clase === 'ajuste_de_division')
      return this.ajustesDe(sql`cultivos.devolver_ajuste_de_variacion(${pendiente.ajusteId}::uuid, ${fecha}::date)`);
    const { divisionId, recalculoId } = pendiente;
    return this.ajustesDe(
      sql`cultivos.devolver_parte_del_origen_cerrado(${divisionId}::uuid, ${recalculoId}::uuid, ${fecha}::date)`,
    );
  }

  private async ajustesDe(llamada: SQL): Promise<Devolucion> {
    const resultado = await transaccionEnCurso().execute<FilaDevuelta>(
      sql`select ${COLUMNAS_DE_AJUSTE} from ${llamada}`,
    );
    return { recalculo: null, ajustes: resultado.rows.map(aDevuelto) };
  }

  private async devolverRecalculo(recalculoId: string, fecha: string): Promise<Devolucion> {
    const resultado = await transaccionEnCurso().execute<FilaDevuelta & { recalculo_id: string }>(
      sql`select recalculo_id, ${COLUMNAS_DE_AJUSTE}
            from cultivos.devolver_recalculo_de_variacion(${recalculoId}::uuid, ${fecha}::date)`,
    );
    const [primera] = resultado.rows;
    if (!primera) return { recalculo: null, ajustes: [] };
    const ajustes = resultado.rows.filter((fila) => fila.ajuste_id !== null).map(aDevuelto);
    return { recalculo: await recalculoDevuelto(primera.recalculo_id), ajustes };
  }
}
