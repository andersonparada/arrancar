import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { RepartoDelRecibo } from '../../dominio/reparto/repartir-el-recibo.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  NumeracionDeRecibo,
  ReciboConLineas,
  ReciboParaGuardar,
  RepositorioDeRecibos,
} from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { ReciboRecalculado } from '../../dominio/ajuste-de-linea.js';
import { NovedadesCambiaron } from '../../dominio/errores-de-vacaciones.js';
import type { LineaCalculada } from '../../dominio/calculo/salida.js';
import { computosDeFiniquito } from './computos-de-finiquito.tablas.js';
import { filaDeComputo } from './computos-de-finiquito.mapeador.js';
import { costosDeRecibo } from './costos-de-recibo.tablas.js';
import { conIdentificador, filaDeCosto, filasDeReparto } from './repartos.mapeador.js';
import { repartosDeLinea } from './repartos-de-linea.tablas.js';
import { columnasDeLaLinea, lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { medicionDelRecibo } from './medicion-de-disputa.mapeador.js';
import {
  avisosDespuesDelAjuste,
  filaDeLinea,
  filaDeRecibo,
  lineaGuardada,
  totalesDelRecibo,
} from './recibos.mapeadores.js';
import { novedades } from './novedades.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { columnasDelRecibo, recibos } from './recibos.tablas.js';

/** Cuántas filas se insertan por consulta: una consulta lleva a lo más 65 535 parámetros. */
const FILAS_POR_CONSULTA = 500;

/** Guarda y reemplaza los recibos de una planilla, con la seguridad por empresa, localidad y grupo (RLS) de la base. */
export class RepositorioDeRecibosDrizzle implements RepositorioDeRecibos {
  async numerosDeLaPlanilla(planillaId: string): Promise<NumeracionDeRecibo[]> {
    return transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        periodoDesde: recibos.periodoDesde,
        numero: recibos.numero,
        anio: recibos.anio,
      })
      .from(recibos)
      .where(eq(recibos.planillaId, planillaId));
  }

  async reemplazar(
    planilla: PlanillaParaLeer,
    datos: { recibos: ReciboParaGuardar[]; novedadIds: string[] },
  ): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.delete(recibos).where(eq(recibos.planillaId, planilla.planillaId));
    await transaccion.update(novedades).set({ planillaId: null }).where(eq(novedades.planillaId, planilla.planillaId));
    if (datos.recibos.length > 0) await this.insertar(planilla, datos.recibos);
    if (datos.novedadIds.length > 0) {
      await this.tomar(planilla.planillaId, datos.novedadIds);
      await this.soltarLasSinLinea(planilla.planillaId);
    }
  }

  /** Solo las que siguen libres y vigentes: otra planilla o una anulación pudo adelantarse. @throws NovedadesCambiaron */
  private async tomar(planillaId: string, novedadIds: string[]): Promise<void> {
    const tomadas = await transaccionEnCurso()
      .update(novedades)
      .set({ planillaId })
      .where(and(inArray(novedades.id, novedadIds), eq(novedades.estado, 'vigente'), isNull(novedades.planillaId)))
      .returning({ id: novedades.id });
    if (tomadas.length !== new Set(novedadIds).size) throw new NovedadesCambiaron();
  }

  /** Una novedad de un descuento solo queda tomada si produjo su línea: si no, se daría por pagada sin pagarse. */
  private async soltarLasSinLinea(planillaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`
      update planilla.novedades n set planilla_id = null
       where n.planilla_id = ${planillaId}::uuid and n.origen = 'descuentos'
         and not exists (
           select 1 from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
            where r.planilla_id = ${planillaId}::uuid and l.novedad_id = n.id)`);
  }

  async conLineasDeLaPersona(planillaId: string, reciboId: string): Promise<ReciboConLineas[]> {
    const transaccion = transaccionEnCurso();
    const [pedido] = await transaccion
      .select({ trabajadorId: recibos.trabajadorId })
      .from(recibos)
      .where(and(eq(recibos.id, reciboId), eq(recibos.planillaId, planillaId)));
    if (!pedido) throw new RecursoNoEncontrado('El recibo');
    const suyos = await this.recibosDeLaPersona(planillaId, pedido.trabajadorId);
    const resultado: ReciboConLineas[] = [];
    for (const recibo of suyos) resultado.push({ ...recibo, lineas: await this.lineasDe(recibo.reciboId) });
    return resultado;
  }

  /**
   * Los recibos de la persona en la planilla con el destino de la persona: su fila de costo sin tarjeta. Si además tiene
   * la de ventas de su comisión, manda la otra.
   */
  private recibosDeLaPersona(planillaId: string, trabajadorId: string) {
    return transaccionEnCurso()
      .selectDistinctOn([recibos.periodoHasta, recibos.relacionId, recibos.id], {
        reciboId: recibos.id,
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        periodoHasta: recibos.periodoHasta,
        periodoDesde: recibos.periodoDesde,
        diasPagados: recibos.diasPagados,
        persona: {
          destino: costosDeRecibo.destino,
          localidadId: costosDeRecibo.localidadDeDestinoId,
          departamentoId: costosDeRecibo.departamentoId,
        },
      })
      .from(recibos)
      .innerJoin(costosDeRecibo, and(eq(costosDeRecibo.reciboId, recibos.id), isNull(costosDeRecibo.tarjetaId)))
      .where(and(eq(recibos.planillaId, planillaId), eq(recibos.trabajadorId, trabajadorId)))
      .orderBy(
        asc(recibos.periodoHasta),
        asc(recibos.relacionId),
        asc(recibos.id),
        asc(sql`${costosDeRecibo.destino} = 'ventas'`),
      );
  }

  private async lineasDe(reciboId: string) {
    const filas = await transaccionEnCurso()
      .select({ linea: columnasDeLaLinea(), codigo: conceptos.codigo, claveDeSistema: conceptos.claveDeSistema })
      .from(lineasDeRecibo)
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(eq(lineasDeRecibo.reciboId, reciboId));
    return filas.map(lineaGuardada);
  }

  async guardarAjuste(reciboId: string, ajuste: ReciboRecalculado, reparto: RepartoDelRecibo): Promise<void> {
    const transaccion = transaccionEnCurso();
    const [recibo] = await transaccion.select(columnasDelRecibo()).from(recibos).where(eq(recibos.id, reciboId));
    if (!recibo) throw new RecursoNoEncontrado('El recibo');
    // Las líneas borran en cascada su reparto; el costo se reescribe, porque la aplicación no puede actualizarlo.
    await transaccion.delete(lineasDeRecibo).where(eq(lineasDeRecibo.reciboId, reciboId));
    await transaccion.delete(costosDeRecibo).where(eq(costosDeRecibo.reciboId, reciboId));
    await this.insertarLineas([{ lineas: ajuste.lineas, recibo, reparto }]);
    const avisos = avisosDespuesDelAjuste(recibo.avisos, ajuste);
    await transaccion
      .update(recibos)
      .set({ ...totalesDelRecibo(ajuste), ...medicionDelRecibo(ajuste.lineas), avisos })
      .where(eq(recibos.id, reciboId));
  }

  async contarAjustes(planillaId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(lineasDeRecibo.origen, 'ajuste_manual')));
    return Number(fila?.total ?? 0);
  }

  async invalidar(planillaId: string): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.update(recibos).set({ vigente: false }).where(eq(recibos.planillaId, planillaId));
    await transaccion.update(novedades).set({ planillaId: null }).where(eq(novedades.planillaId, planillaId));
  }

  private async insertar(planilla: PlanillaParaLeer, lista: ReciboParaGuardar[]): Promise<void> {
    const transaccion = transaccionEnCurso();
    const filas = lista.map((datos) => ({ datos, fila: filaDeRecibo(planilla, datos) }));
    await transaccion.insert(recibos).values(filas.map(({ fila }) => fila));
    const computos = filas.flatMap(({ datos, fila }) => (datos.computos ?? []).map((c) => filaDeComputo(c, fila)));
    if (computos.length > 0) await transaccion.insert(computosDeFiniquito).values(computos);
    await this.insertarLineas(
      filas.map(({ datos, fila }) => ({ lineas: datos.recibo.lineas, recibo: fila, reparto: datos.reparto })),
    );
  }

  /** Las líneas de cada recibo con su reparto, y el resumen del costo por destino. */
  private async insertarLineas(lista: LineasPorInsertar[]): Promise<void> {
    const transaccion = transaccionEnCurso();
    const conIds = lista.map(({ lineas, ...resto }) => ({ ...resto, lineas: lineas.map(conIdentificador) }));
    await enTandas(
      conIds.flatMap(({ lineas, recibo }) => lineas.map((linea) => filaDeLinea(linea, recibo))),
      (filas) => transaccion.insert(lineasDeRecibo).values(filas),
    );
    await enTandas(conIds.flatMap(filasDeReparto), (filas) => transaccion.insert(repartosDeLinea).values(filas));
    await enTandas(
      conIds.flatMap(({ recibo, reparto }) => reparto.costos.map((costo) => filaDeCosto(costo, recibo))),
      (filas) => transaccion.insert(costosDeRecibo).values(filas),
    );
  }
}

/** Las líneas de un recibo por insertar, en el orden en que se repartieron. */
interface LineasPorInsertar {
  lineas: (LineaCalculada & { id?: string; motivoDeAjuste?: string | null })[];
  recibo: { id: string; localidadId: string; grupoDePagoId: string };
  reparto: RepartoDelRecibo;
}

async function enTandas<T>(filas: T[], insertar: (tanda: T[]) => PromiseLike<unknown>): Promise<void> {
  for (let i = 0; i < filas.length; i += FILAS_POR_CONSULTA) await insertar(filas.slice(i, i + FILAS_POR_CONSULTA));
}
