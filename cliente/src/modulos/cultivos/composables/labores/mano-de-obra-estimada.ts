import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CostosDelCiclo, ManoDeObraEstimada } from '../../servicios/labores.api';

/** Las tres cifras del costo de la siembra, nunca una mezclada (`diseno-dia-de-la-cuadrilla.md` §10.4). */
export interface CifraDeCosto {
  nombre: string;
  valor: string;
}

const oSinCalcular = (monto: string | null) => (monto === null ? 'Sin calcular' : formatearMonto(monto));

export const tresCifras = (costos: CostosDelCiclo, estimada: ManoDeObraEstimada): CifraDeCosto[] => [
  { nombre: 'Costo registrado', valor: formatearMonto(costos.costoReal) },
  { nombre: 'Mano de obra estimada, por confirmar', valor: oSinCalcular(estimada.total) },
  { nombre: 'Total con lo estimado (provisional)', valor: oSinCalcular(estimada.totalConLoEstimado) },
];

export const desgloseDeLoEstimado = (estimada: ManoDeObraEstimada): CifraDeCosto[] => [
  { nombre: 'Salario, con séptimo', valor: formatearMonto(estimada.salarial) },
  { nombre: 'Bonificación incentivo', valor: formatearMonto(estimada.bonificacion) },
  { nombre: 'Cuotas patronales', valor: formatearMonto(estimada.cuotasPatronales) },
  { nombre: 'Prestaciones', valor: formatearMonto(estimada.prestaciones) },
];

const labores = (cuantas: number) => `${cuantas} ${cuantas === 1 ? 'labor' : 'labores'}`;

/** Lo que impide confiar en la cifra, dicho para corregirlo. */
export function avisosDeLoEstimado(estimada: ManoDeObraEstimada): string[] {
  const { faltanCargas, laboresIncompletas, laboresPendientes } = estimada;
  const avisos: string[] = [];
  if (laboresPendientes) avisos.push(`Falta pagar en la planilla ${labores(laboresPendientes)}.`);
  if (laboresIncompletas) avisos.push(`Faltan precios o cantidades en ${labores(laboresIncompletas)}.`);
  if (faltanCargas) avisos.push('Faltan las cargas: póngalas en la configuración de Cultivos.');
  if (laboresIncompletas || faltanCargas) avisos.push('Todavía no sirve para sacar un costo por caja.');
  return avisos;
}
