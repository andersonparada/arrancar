import { and, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaNuevaDelAuxiliar } from '../../aplicacion/puertos/labores.js';
import {
  CicloDeLaDivisionCerrado,
  MovimientoAnteriorALaDivision,
  RubroDelOrigenNegativo,
} from '../../dominio/errores-de-divisiones.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';

/** La fila que va a entrar al auxiliar, ya con la fecha del hecho que la causa. */
export type FilaPorAgregar = FilaNuevaDelAuxiliar & { fechaDelHecho: string };

/**
 * Lo que protege una fila nueva del auxiliar cuando el ciclo es parte de una división vigente (`diseno-cultivos.md`
 * §22.3): el ciclo nuevo no acepta fechas de antes de su división; con `al_origen`, el origen no queda con un rubro
 * negativo; con `repartir`, el costo anterior a la división no llega a un ciclo nuevo ya cerrado.
 * Las filas del traslado (la propia división, sus ajustes y su anulación) no pasan por aquí.
 */
export class GuardasDeDivision {
  async comprobar(fila: FilaPorAgregar): Promise<void> {
    if (fila.origen === 'traslado_entre_ciclos') return;
    await this.exigirDespuesDeLaDivision(fila);
    await this.exigirRubroSinNegativo(fila);
    await this.exigirCiclosNuevosAbiertos(fila);
  }

  private async exigirDespuesDeLaDivision(fila: FilaPorAgregar): Promise<void> {
    const [division] = await transaccionEnCurso()
      .select({ fecha: divisionesDeCiclo.fecha })
      .from(divisionesDeCiclo)
      .where(and(eq(divisionesDeCiclo.cicloNuevoId, fila.cicloId), eq(divisionesDeCiclo.estado, 'vigente')));
    if (division && fila.fecha < division.fecha) throw new MovimientoAnteriorALaDivision(division.fecha);
  }

  /** Solo con `al_origen` el costo se queda en el origen, y solo un cargo que resta puede dejar el rubro en negativo. */
  private async exigirRubroSinNegativo(fila: FilaPorAgregar): Promise<void> {
    if (fila.montoCentavos >= 0 || fila.rubroId === null || !esCargo(fila.origen)) return;
    if (!(await this.esOrigenQueSeQuedaConElCosto(fila))) return;
    const [saldo] = await transaccionEnCurso()
      .select({ centavos: sql<string>`coalesce(sum(round(${costosDelCiclo.monto} * 100)), 0)` })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.cicloId, fila.cicloId),
          eq(costosDelCiclo.rubroId, fila.rubroId),
          inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO]),
          isNotNull(costosDelCiclo.rubroId),
        ),
      );
    if (Number(saldo?.centavos ?? 0) + fila.montoCentavos < 0) throw new RubroDelOrigenNegativo();
  }

  private async esOrigenQueSeQuedaConElCosto(fila: FilaPorAgregar): Promise<boolean> {
    const [division] = await transaccionEnCurso()
      .select({ id: divisionesDeCiclo.id })
      .from(divisionesDeCiclo)
      .where(
        and(
          eq(divisionesDeCiclo.cicloDeOrigenId, fila.cicloId),
          eq(divisionesDeCiclo.estado, 'vigente'),
          eq(divisionesDeCiclo.politicaDeCostoTardio, 'al_origen'),
          gte(divisionesDeCiclo.fecha, fila.fechaDelHecho),
        ),
      )
      .limit(1);
    return division !== undefined;
  }

  /**
   * Un cargo anterior a una división `repartir` (y a las de sus ciclos nuevos, en cadena) se reparte con ellos: si alguno
   * ya cerró no puede recibirlo. El recálculo de insumos no pasa por aquí: su parte va a variación (§22.3).
   */
  private async exigirCiclosNuevosAbiertos(fila: FilaPorAgregar): Promise<void> {
    if (fila.rubroId === null || !esCargo(fila.origen)) return;
    const resultado = await transaccionEnCurso().execute<{ nombre: string }>(sql`
      with recursive cadena as (
        select d.ciclo_nuevo_id from cultivos.divisiones_de_ciclo d
         where d.ciclo_de_origen_id = ${fila.cicloId}::uuid and d.estado = 'vigente'
           and d.politica_de_costo_tardio = 'repartir' and d.fecha >= ${fila.fechaDelHecho}::date
        union
        select d.ciclo_nuevo_id from cultivos.divisiones_de_ciclo d
          join cadena c on d.ciclo_de_origen_id = c.ciclo_nuevo_id
         where d.estado = 'vigente' and d.politica_de_costo_tardio = 'repartir' and d.fecha >= ${fila.fechaDelHecho}::date)
      select y.nombre from cultivos.ciclos y join cadena c on c.ciclo_nuevo_id = y.id
       where y.estado not in ('planificado', 'en_curso') order by y.nombre limit 1`);
    const cerrado = resultado.rows[0];
    if (cerrado) throw new CicloDeLaDivisionCerrado(cerrado.nombre);
  }
}

function esCargo(origen: string): boolean {
  return (ORIGENES_DE_CARGO as readonly string[]).includes(origen);
}
