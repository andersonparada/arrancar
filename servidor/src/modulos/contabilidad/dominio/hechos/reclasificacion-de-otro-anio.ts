/**
 * Reclasificar lo de un ejercicio anterior (CT-ORI-n): lo de balance va a su cuenta y lo de resultados, a «Ajustes de
 * ejercicios anteriores», porque este año no tuvo ese gasto ni ese ingreso.
 */
import type { TipoDeCuentaDeLinea } from './cuenta-segun-el-origen.js';
import type { LineaPlanificada } from './plan-de-hecho.js';

export interface LineaConSuCuenta {
  linea: LineaPlanificada & { cuentaId: string };
  tipo: TipoDeCuentaDeLinea;
}

export interface ReclasificacionDeOtroAnio {
  /** Sin ninguna, la utilidad y los saldos no cambian: no hay partida. */
  lineas: LineaPlanificada[];
  /** Si cambió de cuenta algo de resultados: el contador lo revisa. */
  tocaResultados: boolean;
}

const netoDe = (lineas: readonly LineaConSuCuenta[]) =>
  lineas.reduce((neto, { linea }) => neto + linea.debe - linea.haber, 0);

/** Las de las cuentas que de verdad cambian: lo que entra y sale de una misma no cuenta. */
function queCambian(lineas: readonly LineaConSuCuenta[]): LineaConSuCuenta[] {
  const cambian = new Set(
    lineas
      .map(({ linea }) => linea.cuentaId)
      .filter((id) => netoDe(lineas.filter(({ linea }) => linea.cuentaId === id)) !== 0),
  );
  return lineas.filter(({ linea }) => cambian.has(linea.cuentaId));
}

export function reclasificacionDeOtroAnio(lineas: readonly LineaConSuCuenta[]): ReclasificacionDeOtroAnio {
  const cambian = queCambian(lineas);
  const deResultados = cambian.filter(({ tipo }) => tipo === 'resultados');
  const deBalance = cambian.filter(({ tipo }) => tipo === 'balance').map(({ linea }) => linea);
  const neto = netoDe(deResultados);
  const ajuste: LineaPlanificada = {
    rol: 'ajustes_de_ejercicios_anteriores',
    debe: Math.max(neto, 0),
    haber: Math.max(-neto, 0),
  };
  return { lineas: neto === 0 ? deBalance : [...deBalance, ajuste], tocaResultados: deResultados.length > 0 };
}
