import { ReglaDePlanillaAnulada, ReglaDePlanillaAprobada } from './reglas/planilla-aprobada.js';
import {
  ReglaDeDeclaracionPagada,
  ReglaDeIsrRetenidoPagado,
  ReglaDePagoDeDeclaracionAnulado,
  ReglaDePagoDeIsrAnulado,
} from './reglas/planilla-declaraciones.js';
import { ReglaDeAjusteMinimoAnulado, ReglaDeAjusteMinimoRegistrado } from './reglas/planilla-ajuste-minimo.js';
import { ReglaDeAbonoDePlanillaAnulado, ReglaDeAbonoDePlanillaRegistrado } from './reglas/planilla-abonos.js';
import { ReglaDeDeudaPorDanosAnulada, ReglaDeDeudaPorDanosRegistrada } from './reglas/planilla-deudas.js';
import {
  ReglaDeCondonacionDePlanillaAnulada,
  ReglaDeCondonacionDePlanillaRegistrada,
} from './reglas/planilla-condonaciones.js';
import {
  ReglaDeReintegroDePlanillaAnulado,
  ReglaDeReintegroDePlanillaRegistrado,
} from './reglas/planilla-reintegros.js';
import {
  ReglaDePagoDeRetencionAnulado,
  ReglaDeReasignacionDeRetencionQuitada,
  ReglaDeRetencionPagada,
  ReglaDeRetencionReasignada,
} from './reglas/planilla-retenciones.js';
import { ReglaDeAnticipoDePlanillaAnulado, ReglaDeAnticipoDePlanillaPagado } from './reglas/planilla-anticipos.js';
import {
  ReglaDeEntregaDePagoDeshecha,
  ReglaDePagoDePlanillaAnulado,
  ReglaDePagoDePlanillaRegistrado,
  ReglaDeRetiroDePlanillaAbierto,
  ReglaDeRetiroDePlanillaAnulado,
  ReglaDeRetiroDePlanillaLiquidado,
} from './reglas/planilla-pagos.js';
import type { ReglaDeHecho } from './plan-de-hecho.js';

/** Las reglas de los hechos de Planilla. */
export function reglasDePlanilla(): ReglaDeHecho[] {
  return [
    new ReglaDePlanillaAprobada(),
    new ReglaDePlanillaAnulada(),
    new ReglaDePagoDePlanillaRegistrado(),
    new ReglaDePagoDePlanillaAnulado(),
    new ReglaDeEntregaDePagoDeshecha(),
    new ReglaDeRetiroDePlanillaAbierto(),
    new ReglaDeRetiroDePlanillaLiquidado(),
    new ReglaDeRetiroDePlanillaAnulado(),
    new ReglaDeAjusteMinimoRegistrado(),
    new ReglaDeAjusteMinimoAnulado(),
    new ReglaDeDeclaracionPagada(),
    new ReglaDePagoDeDeclaracionAnulado(),
    new ReglaDeIsrRetenidoPagado(),
    new ReglaDePagoDeIsrAnulado(),
    new ReglaDeAnticipoDePlanillaPagado(),
    new ReglaDeAnticipoDePlanillaAnulado(),
    ...reglasDeDescuentos(),
    new ReglaDeRetencionPagada(),
    new ReglaDePagoDeRetencionAnulado(),
    new ReglaDeRetencionReasignada(),
    new ReglaDeReasignacionDeRetencionQuitada(),
  ];
}

/** Las de lo que se le cobra o se le devuelve a una persona fuera de la planilla. */
function reglasDeDescuentos(): ReglaDeHecho[] {
  return [
    new ReglaDeAbonoDePlanillaRegistrado(),
    new ReglaDeAbonoDePlanillaAnulado(),
    new ReglaDeReintegroDePlanillaRegistrado(),
    new ReglaDeReintegroDePlanillaAnulado(),
    new ReglaDeCondonacionDePlanillaRegistrada(),
    new ReglaDeCondonacionDePlanillaAnulada(),
    new ReglaDeDeudaPorDanosRegistrada(),
    new ReglaDeDeudaPorDanosAnulada(),
  ];
}
