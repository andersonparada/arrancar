import { ejercicioDe, fechaDelCostoRaiz, type CostoConFechaPropia } from '../../../dominio/hechos/costo-con-fecha.js';
import { registraLaSalida } from '../../../dominio/hechos/movimientos-de-la-linea.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { esDeResultados } from './vuelta-de-costo-manual.js';

/** Al anular manda el año del registro del costo raíz; sin él (o al registrar), la fecha del propio costo. */
async function ejercicioDelCosto(
  { pendientes }: DependenciasDeHechos,
  { fechaDelCosto, raiz }: CostoConFechaPropia,
): Promise<number> {
  if (!raiz) return ejercicioDe(fechaDelCosto);
  const eventos = await pendientes.conDato([raiz.salida.evento], raiz.salida);
  const registro = eventos.filter(({ evento }) => registraLaSalida(evento, raiz.clave)).at(-1);
  return ejercicioDe(registro ? fechaDelCostoRaiz(registro.evento, raiz.clave) : fechaDelCosto);
}

const aAjustes = ({ debe, haber }: LineaPlanificada): LineaPlanificada => ({
  rol: 'ajustes_de_ejercicios_anteriores',
  debe,
  haber,
});

/** Los índices de las contrapartidas de resultados de un costo de un año anterior al de la partida. */
async function contrapartidasDeOtroAnio(
  dependencias: DependenciasDeHechos,
  plan: PartidaPlanificada,
): Promise<number[]> {
  if (!plan.lineas.some((linea) => linea.costoConFecha)) return [];
  const dia = await dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
  const cambian: number[] = [];
  for (const [indice, linea] of plan.lineas.entries()) {
    if (!linea.costoConFecha) continue;
    const anterior = (await ejercicioDelCosto(dependencias, linea.costoConFecha)) < ejercicioDe(dia);
    if (anterior && (await esDeResultados(dependencias, linea))) cambian.push(indice);
  }
  return cambian;
}

/**
 * En un bien de control la otra línea es el gasto del concepto: de resultados, también va a ajustes, como al anularlo;
 * si no, la partida inflaría los ingresos y los gastos de este año.
 */
async function gastoDelControl(dependencias: DependenciasDeHechos, plan: PartidaPlanificada): Promise<number[]> {
  if (!plan.salidaDePuente) return [];
  const indice = plan.lineas.findIndex((linea) => linea.rol === 'gasto_por_concepto');
  return (await esDeResultados(dependencias, plan.lineas[indice]!)) ? [indice] : [];
}

/**
 * Un costo manual de un año anterior cuya contrapartida es de resultados va a ajustes de ejercicios anteriores, en el
 * mismo lado y por el mismo monto, para no cambiar el resultado de este año (CT-ORI-l). La partida no corrige la
 * declaración: deja el aviso.
 * @throws FaltaEnlace si la procedencia, el concepto o los ajustes no tienen cuenta.
 */
export async function costoManualDeOtroAnio(
  dependencias: DependenciasDeHechos,
  plan: PartidaPlanificada,
): Promise<PartidaPlanificada> {
  const contrapartidas = await contrapartidasDeOtroAnio(dependencias, plan);
  if (contrapartidas.length === 0) return plan;
  const cambian = new Set([...contrapartidas, ...(await gastoDelControl(dependencias, plan))]);
  const lineas = plan.lineas.map((linea, indice) => (cambian.has(indice) ? aAjustes(linea) : linea));
  return { ...plan, lineas, aviso: 'costo_de_activo_de_ejercicio_anterior' };
}
