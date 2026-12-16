import type { ReportesPorClave } from '../../servicios/reportes.api';
import type { ClaveDeReporte } from './definiciones-de-reportes';
import { vistaDeCargaAnimal, vistaDelConteo } from './vista-de-conteo-y-carga';
import { vistaDeExistencias } from './vista-de-existencias';
import { vistaDeGanadoAjeno } from './vista-de-ganado-ajeno';
import { vistaDeGananciaDePeso } from './vista-de-ganancia-de-peso';
import { vistaDeIndicadores } from './vista-de-indicadores';
import { vistaDelBalanceDeLeche } from './vista-de-leche';
import { vistaDeMortalidad } from './vista-de-mortalidad';
import { vistaDeMovimiento } from './vista-de-movimiento';
import type { VistaDeReporte } from './vista-de-reporte';
import { vistaDeBajas, vistaDeRetiros } from './vista-de-bajas';
import { vistaDeComprasYVentas, vistaDeGuias } from './vista-de-salidas';

/** Lo que algunos reportes necesitan de fuera: el servidor da la finca del balance de leche solo por su id. */
export interface ContextoDeVista {
  nombreDeFinca: (id: string) => string;
}

type Constructor<K extends ClaveDeReporte> = (datos: ReportesPorClave[K], contexto: ContextoDeVista) => VistaDeReporte;

const VISTAS: { [K in ClaveDeReporte]: Constructor<K> } = {
  movimientoDelHato: vistaDeMovimiento,
  existencias: vistaDeExistencias,
  conteo: vistaDelConteo,
  mortalidad: vistaDeMortalidad,
  cargaAnimal: vistaDeCargaAnimal,
  ganadoAjeno: vistaDeGanadoAjeno,
  gananciaDePeso: vistaDeGananciaDePeso,
  indicadores: vistaDeIndicadores,
  guias: vistaDeGuias,
  comprasYVentas: vistaDeComprasYVentas,
  bajas: vistaDeBajas,
  retiros: vistaDeRetiros,
  balanceDeLeche: (datos, contexto) => vistaDelBalanceDeLeche(datos, contexto.nombreDeFinca),
};

type Respuesta = ReportesPorClave[ClaveDeReporte];

/** El reporte que trajo el servidor, traducido a lo que se pinta (secciones de tabla, cifras y avisos). */
export function vistaDe(clave: ClaveDeReporte, datos: Respuesta, contexto: ContextoDeVista): VistaDeReporte {
  return (VISTAS[clave] as (datos: Respuesta, contexto: ContextoDeVista) => VistaDeReporte)(datos, contexto);
}
