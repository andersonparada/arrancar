import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  GoceParaConstancia,
  HojaDelGoce,
  ReciboDelGoce,
} from '../../aplicacion/dto/constancia-de-vacaciones.dto.js';
import type { ConsultasDeConstanciasDeVacaciones } from '../../aplicacion/puertos/puertos-de-constancia-de-vacaciones.js';
import { condiciones } from './condiciones.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { novedades } from './novedades.tablas.js';
import { pagos } from './pagos.tablas.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const COLUMNAS_DEL_RECIBO = {
  novedadId: lineasDeRecibo.novedadId,
  reciboId: recibos.id,
  planillaId: planillas.id,
  numero: planillas.numero,
  anio: planillas.anio,
  estado: planillas.estado,
  fechaDePago: planillas.fechaDePago,
  pagadoEl: sql<string | null>`coalesce(${pagos.fechaDeEntrega}, ${pagos.fecha})::text`,
  nombre: terceros.nombreMostrar,
};

/** Un goce vigente en un recibo vigente de una planilla de vacaciones que no está anulada. */
const reciboVigenteDeGoce = (filtro: SQL) =>
  and(
    filtro,
    eq(novedades.motivoDeAusencia, 'vacaciones'),
    eq(novedades.estado, 'vigente'),
    eq(planillas.tipo, 'vacaciones'),
    ne(planillas.estado, 'anulada'),
    eq(recibos.vigente, true),
  );

/** Los recibos que pagan goces, por nombre de la persona. */
async function recibosDeGoces(filtro: SQL): Promise<ReciboDelGoce[]> {
  const filas = await transaccionEnCurso()
    .selectDistinct(COLUMNAS_DEL_RECIBO)
    .from(lineasDeRecibo)
    .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .leftJoin(pagosDeRecibos, and(eq(pagosDeRecibos.reciboId, recibos.id), eq(pagosDeRecibos.vigente, true)))
    .leftJoin(pagos, eq(pagos.id, pagosDeRecibos.pagoId))
    .innerJoin(novedades, eq(novedades.id, lineasDeRecibo.novedadId))
    .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(reciboVigenteDeGoce(filtro))
    .orderBy(asc(terceros.nombreMostrar), asc(lineasDeRecibo.novedadId));
  return filas.map(({ novedadId, reciboId, planillaId, nombre: _nombre, ...planilla }) => ({
    novedadId: novedadId!,
    reciboId,
    planilla: { id: planillaId, ...planilla },
  }));
}

export class ConsultasDeConstanciasDeVacacionesDrizzle implements ConsultasDeConstanciasDeVacaciones {
  async goce(novedadId: string): Promise<GoceParaConstancia | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        novedadId: novedades.id,
        trabajadorId: novedades.trabajadorId,
        nombre: terceros.nombreMostrar,
        codigo: trabajadores.codigo,
        primerDia: novedades.fecha,
        dias: novedades.cantidad,
        diasHabiles: novedades.diasHabiles,
        pago: novedades.pagoDeVacaciones,
        hoja: novedades.constanciaDeVacaciones,
      })
      .from(novedades)
      .innerJoin(trabajadores, eq(trabajadores.id, novedades.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(
        and(eq(novedades.id, novedadId), eq(novedades.estado, 'vigente'), eq(novedades.motivoDeAusencia, 'vacaciones')),
      );
    if (!fila) return null;
    const { dias, diasHabiles, pago, ...resto } = fila;
    return { ...resto, diasCalendario: Number(dias), diasHabiles: diasHabiles!, pago: pago! };
  }

  async reciboDe(novedadId: string): Promise<ReciboDelGoce | null> {
    const [recibo] = await recibosDeGoces(eq(lineasDeRecibo.novedadId, novedadId));
    return recibo ?? null;
  }

  recibosDeLaPlanilla(planillaId: string): Promise<ReciboDelGoce[]> {
    return recibosDeGoces(eq(planillas.id, planillaId));
  }

  async guardarHoja(novedadId: string, hoja: HojaDelGoce): Promise<void> {
    await transaccionEnCurso()
      .update(novedades)
      .set({ constanciaDeVacaciones: hoja })
      .where(eq(novedades.id, novedadId));
  }

  async puesto(condicionId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ puesto: condiciones.nombreDelPuesto })
      .from(condiciones)
      .where(eq(condiciones.id, condicionId));
    return fila?.puesto ?? '';
  }
}
