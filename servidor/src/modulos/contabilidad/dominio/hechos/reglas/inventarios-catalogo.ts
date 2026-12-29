import type { ReglaDeHecho } from '../plan-de-hecho.js';
import { ReglaDeAjusteDeInventario } from './inventarios-ajustes.js';
import { ReglaDeDocumentoDeInventarioAnulado } from './inventarios-anulacion.js';
import { ReglaDeCostoAjustado } from './inventarios-costo-ajustado.js';
import { ReglaDeCostoRecalculado } from './inventarios-costo-recalculado.js';
import {
  ReglaDeDeterioroAnulado,
  ReglaDeDeterioroRegistrado,
  ReglaDeDeterioroRevertido,
} from './inventarios-deterioro.js';
import { ReglaDeDevolucionAProveedor, ReglaDeEntradaDeInventario } from './inventarios-entradas.js';
import { reglasDeLoPorFacturar } from './inventarios-por-facturar.js';
import { ReglaDeRestoDeCompra } from './inventarios-restos.js';
import { ReglaDeSoporteCompletado, ReglaDeSoporteRetirado } from './inventarios-soporte.js';
import {
  ReglaDeSaldoInicialCorregido,
  ReglaDeSaldoInicialEliminado,
  ReglaDeSaldoInicialRegistrado,
} from './inventarios-saldos-iniciales.js';
import { ReglaDeDevolucionDeObra, ReglaDeSalidaEspecial, ReglaDeSalidaPorConsumo } from './inventarios-salidas.js';
import { ReglaDeDevolucionDeVenta, ReglaDeSalidaPorVenta } from './inventarios-ventas.js';

/** Las reglas de Inventarios. El traslado, el método y el cierre de mes no son hechos contables. */
export const reglasDeInventarios = (): ReglaDeHecho[] => [
  new ReglaDeEntradaDeInventario(),
  new ReglaDeDevolucionAProveedor(),
  new ReglaDeCostoAjustado(),
  new ReglaDeCostoRecalculado(),
  new ReglaDeSaldoInicialRegistrado(),
  new ReglaDeSaldoInicialCorregido(),
  new ReglaDeSaldoInicialEliminado(),
  new ReglaDeSalidaPorConsumo(),
  new ReglaDeSalidaEspecial(),
  new ReglaDeDevolucionDeObra(),
  new ReglaDeSalidaPorVenta(),
  new ReglaDeDevolucionDeVenta(),
  new ReglaDeAjusteDeInventario(),
  new ReglaDeRestoDeCompra(),
  new ReglaDeSoporteCompletado(),
  new ReglaDeSoporteRetirado(),
  new ReglaDeDeterioroRegistrado(),
  new ReglaDeDeterioroRevertido(),
  new ReglaDeDeterioroAnulado(),
  new ReglaDeDocumentoDeInventarioAnulado(),
  ...reglasDeLoPorFacturar(),
];
