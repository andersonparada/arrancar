import { ReglaDeVentaAnulada, ReglaDeVentaEntregada, ReglaDeVentaRegistrada } from './reglas/ventas-de-control.js';
import { ReglaDeVentaCertificada, ReglaDeVentaSinFacturaAjustada } from './reglas/ventas-por-certificar.js';
import {
  ReglaDeAjusteDeConteoRegistrado,
  ReglaDeDepositoRegistrado,
  ReglaDeSalidaRegistrada,
  ReglaDeEntradaRegistrada,
} from './reglas/dinero-guardado.js';
import { ReglaDeDineroGuardadoAnulado } from './reglas/dinero-guardado-anulado.js';
import { ReglaDeDocumentoDeVentaDeBaja, ReglaDeDocumentoDeVentaRegistrado } from './reglas/ventas-del-libro.js';
import { ReglaDeNotaRechazadaSinEfecto, ReglaDeRebajaVueltaACobrar } from './reglas/ventas-notas-rechazadas.js';
import {
  ReglaDeDevolucionDeVentaRegistrada,
  ReglaDeDevolucionDeVentasAnulada,
  ReglaDeSaldoDevuelto,
} from './reglas/ventas-devoluciones.js';
import { ReglaDeVentasSinRegla } from './reglas/ventas-sin-regla.js';
import { ReglaDeCobroAnulado, ReglaDeCobroRegistrado } from './reglas/cobros.js';
import { ReglaDeRetencionDesaplicada, ReglaDeSaldoAplicado, ReglaDeSaldoDesaplicado } from './reglas/cobros-saldos.js';
import type { ReglaDeHecho } from './plan-de-hecho.js';

/** Lo de Ventas y cobros y del Libro de ventas; lo que no tiene regla queda a la vista (`ReglaDeVentasSinRegla`). */
export function reglasDeVentas(): ReglaDeHecho[] {
  const conRegla = [
    ...reglasDeVentaSinFactura(),
    ...reglasDeCobros(),
    ...reglasDelLibroDeVentas(),
    ...reglasDelDineroGuardado(),
  ];
  return [...conRegla, new ReglaDeVentasSinRegla(conRegla.flatMap((regla) => regla.nombres))];
}

const reglasDelDineroGuardado = () => [
  new ReglaDeDepositoRegistrado(),
  new ReglaDeSalidaRegistrada(),
  new ReglaDeEntradaRegistrada(),
  new ReglaDeAjusteDeConteoRegistrado(),
  new ReglaDeDineroGuardadoAnulado(),
];

const reglasDelLibroDeVentas = () => [
  new ReglaDeDocumentoDeVentaRegistrado(),
  new ReglaDeDocumentoDeVentaDeBaja(),
  new ReglaDeNotaRechazadaSinEfecto(),
  new ReglaDeRebajaVueltaACobrar(),
];

const reglasDeVentaSinFactura = () => [
  new ReglaDeVentaRegistrada(),
  new ReglaDeVentaEntregada(),
  new ReglaDeVentaAnulada(),
  new ReglaDeVentaCertificada(),
  new ReglaDeVentaSinFacturaAjustada(),
  new ReglaDeDevolucionDeVentaRegistrada(),
  new ReglaDeSaldoDevuelto(),
  new ReglaDeDevolucionDeVentasAnulada(),
];

const reglasDeCobros = () => [
  new ReglaDeCobroRegistrado(),
  new ReglaDeCobroAnulado(),
  new ReglaDeSaldoAplicado(),
  new ReglaDeSaldoDesaplicado(),
  new ReglaDeRetencionDesaplicada(),
];
