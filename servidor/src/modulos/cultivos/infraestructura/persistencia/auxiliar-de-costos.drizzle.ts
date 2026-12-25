import { and, asc, eq, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CostoDelCicloDto, CostosDelAuxiliarDto, TrasladoDelCicloDto } from '../../aplicacion/dto/labor.dto.js';
import type { AuxiliarDeCostos, FilaNuevaDelAuxiliar } from '../../aplicacion/puertos/labores.js';
import { juntarLaPlanilla } from '../../dominio/costos-de-planilla-juntos.js';
import { ciclos } from './ciclos.tablas.js';
import { costosDePlanilla } from './costos-de-planilla.tablas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO, type OrigenDeCosto } from './costos-del-ciclo.tablas.js';
import { trasladosDelCiclo } from './traslados-del-ciclo.drizzle.js';
import { GuardasDeDivision } from './guardas-de-division.drizzle.js';
import { rubros } from './rubros.tablas.js';

/** El auxiliar de costos: solo se agregan filas (la aplicación no tiene `update` ni `delete` sobre la tabla). */
export class AuxiliarDeCostosDrizzle implements AuxiliarDeCostos {
  private readonly guardas = new GuardasDeDivision();

  async agregar(fila: FilaNuevaDelAuxiliar): Promise<void> {
    const fechaDelHecho = fila.fechaDelHecho ?? (await this.fechaDelHechoDe(fila));
    await this.guardas.comprobar({ ...fila, fechaDelHecho });
    const bd = transaccionEnCurso();
    const [nueva] = await bd
      .insert(costosDelCiclo)
      .values({
        cicloId: fila.cicloId,
        localidadId: fila.localidadId,
        fecha: fila.fecha,
        fechaDelHecho,
        rubroId: fila.rubroId,
        origen: fila.origen as OrigenDeCosto,
        origenId: fila.origenId,
        monto: deCentavos(fila.montoCentavos),
        esReversa: fila.esReversa,
        parcelaId: fila.parcelaId,
        empresaId: fila.empresaId,
      })
      .returning({ id: costosDelCiclo.id });
    // Un cargo con fecha anterior a una división se reparte entre sus ciclos (CU-6e); la función ignora lo demás.
    if (nueva && fila.origen !== 'traslado_entre_ciclos')
      await bd.execute(sql`select cultivos.repartir_costo_tardio(${nueva.id}::uuid)`);
  }

  /** La de la fila, o en una reversa la de su fila original (mismo origen, registro y ciclo): CU-6e §1. */
  private async fechaDelHechoDe(fila: FilaNuevaDelAuxiliar): Promise<string> {
    if (!fila.esReversa) return fila.fecha;
    const [original] = await transaccionEnCurso()
      .select({ fechaDelHecho: costosDelCiclo.fechaDelHecho })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.cicloId, fila.cicloId),
          eq(costosDelCiclo.origen, fila.origen as OrigenDeCosto),
          eq(costosDelCiclo.origenId, fila.origenId),
          eq(costosDelCiclo.esReversa, false),
        ),
      );
    if (!original) throw new Error(`La reversa de ${fila.origen} ${fila.origenId} no encontró su fila original.`);
    return original.fechaDelHecho;
  }

  async deCiclo(cicloId: string): Promise<CostosDelAuxiliarDto> {
    const [ciclo] = await transaccionEnCurso().select({ id: ciclos.id }).from(ciclos).where(eq(ciclos.id, cicloId));
    if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
    const filas = await transaccionEnCurso()
      .select({ fila: costosDelCiclo, rubroNombre: rubros.nombre })
      .from(costosDelCiclo)
      .leftJoin(rubros, eq(costosDelCiclo.rubroId, rubros.id))
      .where(eq(costosDelCiclo.cicloId, cicloId))
      .orderBy(asc(costosDelCiclo.fecha), asc(costosDelCiclo.creadoEn));
    const idsDeTraslado = filas
      .filter(({ fila }) => fila.origen === 'traslado_entre_ciclos')
      .map(({ fila }) => fila.origenId);
    const traslados = await trasladosDelCiclo(cicloId, idsDeTraslado);
    const enVariacion = await manoDeObraEnVariacion(cicloId);
    return {
      cicloId,
      ...cifrasDelCiclo(filas.map((f) => f.fila)),
      ...(enVariacion === 0 ? {} : { manoDeObraEnVariacion: deCentavos(enVariacion) }),
      filas: juntarLaPlanilla(
        filas.map(({ fila, rubroNombre }) => aDto(fila, rubroNombre, traslados.get(fila.origenId) ?? null)),
        await planillasDelCiclo(cicloId),
      ),
    };
  }

  /** El primer cargo que no sea renta en especie y no tenga su reversa (una fila contraria del mismo origen). */
  async primerCostoVigente(cicloId: string): Promise<string | null> {
    const { rows } = await transaccionEnCurso().execute<{ fecha: string | null }>(sql`
      select min(c.fecha)::text as fecha
        from cultivos.costos_del_ciclo c
       where c.ciclo_id = ${cicloId}::uuid and not c.es_reversa and c.origen <> 'renta_en_especie'
         and not exists (
           select 1 from cultivos.costos_del_ciclo r
            where r.ciclo_id = c.ciclo_id and r.origen = c.origen and r.origen_id = c.origen_id and r.es_reversa)`);
    return rows[0]?.fecha ?? null;
  }
}

/** La planilla de cada fila del auxiliar con ese origen, por el id que ella tiene como `origen_id`. */
async function planillasDelCiclo(cicloId: string): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    .select({ id: costosDePlanilla.id, planillaId: costosDePlanilla.planillaId })
    .from(costosDePlanilla)
    .where(eq(costosDePlanilla.cicloId, cicloId));
  return new Map(filas.map(({ id, planillaId }) => [id, planillaId]));
}

/** Lo que las planillas cargaron a la siembra (con sus reversas) menos lo que de eso está en su auxiliar. */
async function manoDeObraEnVariacion(cicloId: string): Promise<number> {
  const { rows } = await transaccionEnCurso().execute<{ total: string }>(sql`
    select (coalesce((select sum(case when p.tipo = 'reversa' then -1 else 1 end * (p.salarial + p.cargas - p.liberaciones))
                        from cultivos.costos_de_planilla p where p.ciclo_id = ${cicloId}::uuid), 0)
          - coalesce((select sum(k.monto) from cultivos.costos_del_ciclo k
                       where k.ciclo_id = ${cicloId}::uuid and k.origen = 'planilla'), 0))::numeric(14,2)::text as total`);
  return aCentavos(rows[0]!.total);
}

/** El costo real: la suma de las filas de cargo (con sus reversas), sin cosecha, pérdida ni traslado (§3.5). */
function costoRealDe(filas: ReadonlyArray<typeof costosDelCiclo.$inferSelect>): number {
  const cargos: readonly string[] = ORIGENES_DE_CARGO;
  return filas.filter((fila) => cargos.includes(fila.origen)).reduce((suma, fila) => suma + aCentavos(fila.monto), 0);
}

/** Lo gastado, lo que pasó a bodega con las cosechas y lo que queda cargado a la siembra. */
function cifrasDelCiclo(filas: ReadonlyArray<typeof costosDelCiclo.$inferSelect>) {
  const suma = (lista: typeof filas) => lista.reduce((total, fila) => total + aCentavos(fila.monto), 0);
  return {
    costoReal: deCentavos(costoRealDe(filas)),
    pasoABodega: deCentavos(0 - suma(filas.filter((fila) => fila.origen === 'cosecha'))),
    quedaEnElCiclo: deCentavos(suma(filas)),
  };
}

function aDto(
  fila: typeof costosDelCiclo.$inferSelect,
  rubroNombre: string | null,
  traslado: TrasladoDelCicloDto | null,
): CostoDelCicloDto {
  const { id, fecha, fechaDelHecho, origen, origenId, rubroId, parcelaId, monto, esReversa } = fila;
  const esTraslado = origen === 'traslado_entre_ciclos';
  return {
    id,
    fecha,
    fechaDelHecho,
    origen,
    origenId,
    rubroId,
    rubroNombre,
    parcelaId,
    monto,
    esReversa,
    traslado: esTraslado ? traslado : null,
  };
}
