import type { ReglaDeHecho } from '../plan-de-hecho.js';
import {
  ReglaDeAjusteDeDivisionAVariacion,
  ReglaDeAjusteDeDivisionDesdeVariacion,
} from './cultivos-ajustes-de-division.js';
import { ReglaDeAsignacionAnulada, ReglaDeCostoAsignado } from './cultivos-asignaciones.js';
import { ReglaDeCompraYaContada, ReglaDeCompraYaContadaAnulada } from './cultivos-compras-ya-contadas.js';
import {
  ReglaDeCostoDePlanillaAnulado,
  ReglaDeCostoDePlanillaAsignado,
  ReglaDeCostoDePlanillaReclasificado,
} from './cultivos-costo-de-planilla.js';
import { ReglaDeCicloCerrado } from './cultivos-ciclo-cerrado.js';
import {
  ReglaDeCicloReabierto,
  ReglaDeInicioDeProduccionAnulado,
  ReglaDePlantacionEnProduccion,
} from './cultivos-cierres.js';
import { ReglaDeCosechaAnulada, ReglaDeCosechaRegistrada } from './cultivos-cosechas.js';
import { ReglaDeCargoDeDepreciacionAnulado, ReglaDeDepreciacionCargada } from './cultivos-depreciacion.js';
import { ReglaDeInsumosRecalculados } from './cultivos-insumos-recalculados.js';
import { ReglaDeAplicacionAnulada, ReglaDeInsumosAplicados } from './cultivos-insumos.js';
import { ReglaDeJornalesAnulados, ReglaDeJornalesDevengados } from './cultivos-jornales.js';
import { ReglaDePerdidaAnulada, ReglaDePerdidaReclasificada, ReglaDePerdidaRegistrada } from './cultivos-perdidas.js';
import {
  ReglaDeAjusteDeRentaAnulado,
  ReglaDeRentaAjustadaAlCerrar,
  ReglaDeRentaEnEspecieAnulada,
  ReglaDeRentaEnEspecieDevengada,
} from './cultivos-renta-en-especie.js';
import { ReglaDeRepartoAnulado, ReglaDeRepartoRegistrado } from './cultivos-repartos.js';

/** Las reglas de Cultivos. La plantación retirada no lleva partida suya: la baja la contabiliza Activos fijos. */
export const reglasDeCultivos = (): ReglaDeHecho[] => [...reglasDeCostos(), ...reglasDeProduccion()];

/** Lo que entra al costo del ciclo sin pasar por la bodega. */
const reglasDeCostos = (): ReglaDeHecho[] => [
  new ReglaDeJornalesDevengados(),
  new ReglaDeJornalesAnulados(),
  new ReglaDeCostoDePlanillaAsignado(),
  new ReglaDeCostoDePlanillaAnulado(),
  new ReglaDeCostoDePlanillaReclasificado(),
  new ReglaDeDepreciacionCargada(),
  new ReglaDeCargoDeDepreciacionAnulado(),
  new ReglaDeCostoAsignado(),
  new ReglaDeAsignacionAnulada(),
  new ReglaDeCompraYaContada(),
  new ReglaDeCompraYaContadaAnulada(),
  new ReglaDeRepartoRegistrado(),
  new ReglaDeRepartoAnulado(),
  new ReglaDeRentaEnEspecieDevengada(),
  new ReglaDeRentaEnEspecieAnulada(),
  new ReglaDeRentaAjustadaAlCerrar(),
  new ReglaDeAjusteDeRentaAnulado(),
  new ReglaDePerdidaRegistrada(),
  new ReglaDePerdidaReclasificada(),
  new ReglaDePerdidaAnulada(),
  new ReglaDeAjusteDeDivisionAVariacion(),
  new ReglaDeAjusteDeDivisionDesdeVariacion(),
];

/** Lo que pasa por Inventarios y Activos fijos, y el cierre del ciclo. */
const reglasDeProduccion = (): ReglaDeHecho[] => [
  new ReglaDeInsumosAplicados(),
  new ReglaDeAplicacionAnulada(),
  new ReglaDeInsumosRecalculados(),
  new ReglaDeCosechaRegistrada(),
  new ReglaDeCosechaAnulada(),
  new ReglaDeCicloCerrado(),
  new ReglaDeCicloReabierto(),
  new ReglaDePlantacionEnProduccion(),
  new ReglaDeInicioDeProduccionAnulado(),
];
