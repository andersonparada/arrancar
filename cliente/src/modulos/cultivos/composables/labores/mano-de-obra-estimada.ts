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

/** Sin total no hay partes que mostrar; sin los porcentajes, cuotas y prestaciones no son «cero». */
export function desgloseDeLoEstimado(estimada: ManoDeObraEstimada): CifraDeCosto[] {
  const calculada = (monto: string) => oSinCalcular(estimada.total === null ? null : monto);
  const deCargas = (monto: string) =>
    estimada.total !== null && estimada.faltanCargas && Number(monto) === 0 ? 'Falta configurar' : calculada(monto);
  return [
    { nombre: 'Salario, con séptimo', valor: calculada(estimada.salarial) },
    { nombre: 'Bonificación incentivo', valor: calculada(estimada.bonificacion) },
    { nombre: 'Cuotas patronales', valor: deCargas(estimada.cuotasPatronales) },
    { nombre: 'Prestaciones', valor: deCargas(estimada.prestaciones) },
  ];
}

const labores = (cuantas: number) => `${cuantas} ${cuantas === 1 ? 'labor' : 'labores'}`;

/** Lo que impide confiar en la cifra, dicho para corregirlo. */
export function avisosDeLoEstimado(estimada: ManoDeObraEstimada): string[] {
  const { faltanCargas, laboresIncompletas, laboresPendientes } = estimada;
  const avisos: string[] = [];
  if (laboresPendientes) {
    const falta = laboresPendientes === 1 ? 'Falta' : 'Faltan';
    avisos.push(`${falta} ${labores(laboresPendientes)} por pagar en la planilla.`);
  }
  if (laboresIncompletas) avisos.push(`Faltan precios o cantidades en ${labores(laboresIncompletas)}.`);
  if (faltanCargas)
    avisos.push(
      'Faltan los porcentajes de cuotas patronales y prestaciones: póngalos en la configuración de Cultivos.',
    );
  if (laboresIncompletas || faltanCargas) avisos.push('Todavía no sirve para sacar un costo por unidad.');
  return avisos;
}
