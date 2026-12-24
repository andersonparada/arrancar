import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { cargasDeCosto, costoSalarialDe } from '../../dominio/reparto-de-costo.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  NumeracionDeRecibo,
  ReciboConLineas,
  ReciboParaGuardar,
  RepositorioDeRecibos,
} from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { ReciboRecalculado } from '../../dominio/ajuste-de-linea.js';
import { computosDeFiniquito } from './computos-de-finiquito.tablas.js';
import { filaDeComputo } from './computos-de-finiquito.mapeador.js';
import { costosDeRecibo } from './costos-de-recibo.tablas.js';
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

/** Cuántas líneas se insertan por consulta: una consulta lleva a lo más 65 535 parámetros. */
const LINEAS_POR_CONSULTA = 500;

/** Guarda y reemplaza los recibos de una planilla, con la seguridad por empresa, localidad y grupo (RLS) de la base. */
export class RepositorioDeRecibosDrizzle implements RepositorioDeRecibos {
  async numerosDeLaPlanilla(planillaId: string): Promise<NumeracionDeRecibo[]> {
    return transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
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
      await transaccion
        .update(novedades)
        .set({ planillaId: planilla.planillaId })
        .where(inArray(novedades.id, datos.novedadIds));
      await this.soltarLasSinLinea(planilla.planillaId);
    }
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
    const suyos = await transaccion
      .select({
        reciboId: recibos.id,
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        periodoHasta: recibos.periodoHasta,
      })
      .from(recibos)
      .where(and(eq(recibos.planillaId, planillaId), eq(recibos.trabajadorId, pedido.trabajadorId)))
      .orderBy(asc(recibos.periodoHasta), asc(recibos.relacionId));
    const resultado: ReciboConLineas[] = [];
    for (const recibo of suyos) resultado.push({ ...recibo, lineas: await this.lineasDe(recibo.reciboId) });
    return resultado;
  }

  private async lineasDe(reciboId: string) {
    const filas = await transaccionEnCurso()
      .select({ linea: columnasDeLaLinea(), codigo: conceptos.codigo, claveDeSistema: conceptos.claveDeSistema })
      .from(lineasDeRecibo)
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(eq(lineasDeRecibo.reciboId, reciboId));
    return filas.map(lineaGuardada);
  }

  async guardarAjuste(reciboId: string, ajuste: ReciboRecalculado): Promise<void> {
    const transaccion = transaccionEnCurso();
    const [recibo] = await transaccion.select(columnasDelRecibo()).from(recibos).where(eq(recibos.id, reciboId));
    if (!recibo) throw new RecursoNoEncontrado('El recibo');
    await transaccion.delete(lineasDeRecibo).where(eq(lineasDeRecibo.reciboId, reciboId));
    for (let i = 0; i < ajuste.lineas.length; i += LINEAS_POR_CONSULTA) {
      const filas = ajuste.lineas.slice(i, i + LINEAS_POR_CONSULTA).map((linea) => filaDeLinea(linea, recibo));
      await transaccion.insert(lineasDeRecibo).values(filas);
    }
    const avisos = avisosDespuesDelAjuste(recibo.avisos, ajuste);
    await transaccion
      .update(recibos)
      .set({ ...totalesDelRecibo(ajuste), ...medicionDelRecibo(ajuste.lineas), avisos })
      .where(eq(recibos.id, reciboId));
    await this.actualizarCosto(reciboId, ajuste);
  }

  async contarAjustes(planillaId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(lineasDeRecibo.origen, 'ajuste_manual')));
    return Number(fila?.total ?? 0);
  }

  /**
   * El costo por destino sigue cuadrando con el recibo: `salarial + cargas = devengado - reintegros + aportes + provisiones - cuota asumida`. La
   * aplicación no puede actualizar el costo (se reescribe): se borra y se vuelve a insertar con los totales nuevos.
   */
  private async actualizarCosto(reciboId: string, { totales, lineas }: ReciboRecalculado): Promise<void> {
    const transaccion = transaccionEnCurso();
    const previos = await transaccion.select().from(costosDeRecibo).where(eq(costosDeRecibo.reciboId, reciboId));
    await transaccion.delete(costosDeRecibo).where(eq(costosDeRecibo.reciboId, reciboId));
    const nuevos = previos.map(({ id: _id, ...fila }) => ({
      ...fila,
      salarial: deCentavos(costoSalarialDe(totales.devengado, lineas)),
      cargas: deCentavos(cargasDeCosto(totales, lineas)),
    }));
    if (nuevos.length > 0) await transaccion.insert(costosDeRecibo).values(nuevos);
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
    const lineas = filas.flatMap(({ datos, fila }) => datos.recibo.lineas.map((linea) => filaDeLinea(linea, fila)));
    for (let i = 0; i < lineas.length; i += LINEAS_POR_CONSULTA) {
      await transaccion.insert(lineasDeRecibo).values(lineas.slice(i, i + LINEAS_POR_CONSULTA));
    }
    const computos = filas.flatMap(({ datos, fila }) => (datos.computos ?? []).map((c) => filaDeComputo(c, fila)));
    if (computos.length > 0) await transaccion.insert(computosDeFiniquito).values(computos);
    await transaccion.insert(costosDeRecibo).values(
      filas.map(({ datos, fila }) => ({
        empresaId: deLaTransaccion.empresa(),
        reciboId: fila.id,
        localidadId: fila.localidadId,
        grupoDePagoId: fila.grupoDePagoId,
        destino: datos.costo.destino,
        localidadDeDestinoId: datos.costo.localidadDeDestinoId,
        departamentoId: datos.costo.departamentoId,
        salarial: deCentavos(datos.costo.salarial),
        cargas: deCentavos(datos.costo.cargas),
      })),
    );
  }
}
