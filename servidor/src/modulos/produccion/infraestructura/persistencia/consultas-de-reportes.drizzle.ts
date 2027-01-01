import type { ConsultasDeReportes } from '../../aplicacion/puertos/consultas-de-reportes.js';
import { estadoDeCosto } from './estado-de-costo.consulta.js';
import { hayLotesDeVarios, ingredientesGastados, lotesHechos, productosHechos } from './reportes-de-lotes.consulta.js';

export const consultasDeReportes = (): ConsultasDeReportes => ({
  productos: productosHechos,
  lotes: lotesHechos,
  ingredientes: ingredientesGastados,
  hayLotesDeVarios,
  estadoDeCosto,
});
