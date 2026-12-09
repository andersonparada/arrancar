import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { HistorialDePesosDeLote, ProyeccionALaMeta } from '../../servicios/pesajes-de-lote.api';

/** Cómo va el lote contra las metas de su plan de levante; lo que no se puede saber queda en `null`. */
export interface AvanceDeLevante {
  /** El peso promedio del último pesaje, en kilos. */
  pesoPromedioKg: number | null;
  pesoMetaKg: number | null;
  /** Qué tanto de la meta de peso se lleva, de 0 a 100 (se detiene en 100 aunque se pase). */
  porcentajeDeLaMeta: number | null;
  gdpRealKg: number | null;
  gdpMetaKg: number | null;
  /** `true` si la ganancia diaria real está por debajo de la meta; `null` si falta alguno de los dos números. */
  gdpPorDebajo: boolean | null;
}

const aNumero = (valor: string | number | null | undefined): number | null =>
  valor === null || valor === undefined ? null : Number(valor);

/** Junta lo que dice el servidor del lote en lo que muestra la tarjeta del plan. */
export function avanceDeLevante(historial: HistorialDePesosDeLote): AvanceDeLevante {
  const ultimo = historial.pesajes[historial.pesajes.length - 1];
  const pesoPromedioKg = ultimo ? ultimo.pesoPromedioKg : null;
  const pesoMetaKg = aNumero(historial.pesoMetaKg);
  const gdpRealKg = historial.gananciaRecienteKg;
  const gdpMetaKg = aNumero(historial.gdpMetaKg);
  return {
    pesoPromedioKg,
    pesoMetaKg,
    porcentajeDeLaMeta:
      pesoPromedioKg !== null && pesoMetaKg ? Math.min(100, Math.round((pesoPromedioKg / pesoMetaKg) * 100)) : null,
    gdpRealKg,
    gdpMetaKg,
    gdpPorDebajo: gdpRealKg !== null && gdpMetaKg !== null ? gdpRealKg < gdpMetaKg : null,
  };
}

/** «A este ritmo llega a la meta el 14 mar 2027 (en 40 días)»; vacío si no hay proyección. */
export function textoDeProyeccion(proyeccion: ProyeccionALaMeta | null): string {
  if (!proyeccion) return '';
  if (proyeccion.dias <= 0) return 'Ya alcanzó el peso meta.';
  const unidad = proyeccion.dias === 1 ? 'día' : 'días';
  return `A este ritmo llega al peso meta el ${formatearFecha(proyeccion.fecha)} (en ${proyeccion.dias} ${unidad}).`;
}
