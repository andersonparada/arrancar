import type { ReglaDeHecho } from '../plan-de-hecho.js';
import { ReglaDeCobroAnulado, ReglaDeCobroRegistrado } from './cobros.js';
import { ReglaDeRetencionDesaplicada, ReglaDeSaldoAplicado, ReglaDeSaldoDesaplicado } from './cobros-saldos.js';
import { ReglaDeCompensacionAnulada, ReglaDeCompensacionRegistrada } from './compensaciones.js';

/** Lo que se cobra, se aplica y se compensa en Ventas y cobros. */
export const reglasDeCobros = (): ReglaDeHecho[] => [
  new ReglaDeCobroRegistrado(),
  new ReglaDeCobroAnulado(),
  new ReglaDeSaldoAplicado(),
  new ReglaDeSaldoDesaplicado(),
  new ReglaDeRetencionDesaplicada(),
  new ReglaDeCompensacionRegistrada(),
  new ReglaDeCompensacionAnulada(),
];
