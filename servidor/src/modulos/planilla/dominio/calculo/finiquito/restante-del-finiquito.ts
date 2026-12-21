import type { MargenDelRecibo } from '../base-de-embargo.js';
import type { LineaCalculada } from '../salida.js';
import { capacidadDeVoluntarios } from '../neto.js';
import type { RestanteDelFiniquito } from './deudas-del-finiquito.js';
import { tomarDe, type Fuente } from './disponible-del-finiquito.js';
import type { FuentesDelFiniquito } from './fuentes-del-finiquito.js';
import {
  contextoDelFiniquito,
  esAjustada,
  esEmbargoDe,
  esLimitadaAjustada,
  porcentajeDeVoluntarios,
} from './lineas-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

/** Lo que ya se decidió antes de los pasos 4 a 6. */
export interface PartesDelRestante {
  propias: readonly LineaCalculada[];
  margen: MargenDelRecibo;
  fuentes: FuentesDelFiniquito;
}

/**
 * Lo que queda para los pasos 4 a 6 tras el IGSS, el ISR y los embargos, y la capacidad de los voluntarios. Esta se mide
 * con lo salarial que queda antes de los embargos, porque son los únicos que le toman: el piso y el límite del art. 96
 * nunca se miden contra la indemnización ni contra lo anual (CT arts. 96, 99 y 100). Los anticipos ajustados a mano se
 * restan de lo disponible; los demás descuentos ajustados a mano (de capacidad limitada) pasan por la capacidad con el
 * resto, primero, y se reducen al límite si lo pasan (`aplicarPedidas`).
 */
export function restanteTras(datos: DatosDeDescuentosDelFiniquito, partes: PartesDelRestante): RestanteDelFiniquito {
  const { propias, margen, fuentes } = partes;
  const disponible = fuentes.restante();
  const salarialAntes = disponible.salarial + fuentes.salarialTomado();
  const anticiposAjustados = propias.filter(
    (linea) => esAjustada(linea) && !esEmbargoDe(linea, datos) && !esLimitadaAjustada(linea, datos),
  );
  tomarDe(
    disponible,
    anticiposAjustados.reduce((suma, linea) => suma + linea.monto, 0),
    ['salarial', 'anual'],
  );
  const contexto = contextoDelFiniquito(datos, propias);
  const { porcentaje } = porcentajeDeVoluntarios(datos);
  const parametros = { ...datos.parametros, embargoComunMaxPct: porcentaje };
  const delLimite = { ...contexto, entrada: { ...contexto.entrada, parametros } };
  const delSalario = { ...margen, disponible: salarialAntes };
  const capacidad = capacidadDeVoluntarios(delLimite, delSalario, fuentes.salarialTomado());
  const fuentesDelAnticipo: Fuente[] = datos.politica.anticipoContraAguinaldoYBono14
    ? ['salarial', 'anual']
    : ['salarial'];
  return { disponible, capacidad, fuentesDelAnticipo };
}
