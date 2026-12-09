import { CatalogoDeReglas } from './catalogo-de-reglas.js';
import type { ReglaDeHecho } from './plan-de-hecho.js';
import { ReglaDeAjusteAnulado, ReglaDeAjusteRegistrado } from './reglas/cuentas-por-pagar-ajustes.js';
import { ReglaDePagoAnulado, ReglaDePagoReaplicado, ReglaDePagoRegistrado } from './reglas/cuentas-por-pagar-pagos.js';
import { ReglaDeReintegroAnulado, ReglaDeReintegroRegistrado } from './reglas/cuentas-por-pagar-reintegros.js';
import {
  ReglaDeRetiroAnulado,
  ReglaDeRetiroLiquidado,
  ReglaDeRetiroReabierto,
  ReglaDeRetiroRegistrado,
} from './reglas/cuentas-por-pagar-retiros.js';
import { ReglaDeDocumentoPorPagarSinPartida } from './reglas/cuentas-por-pagar-sin-partida.js';
import { ReglaDeDocumentoAnulado, ReglaDeDocumentoEliminado } from './reglas/libro-de-compras-bajas.js';
import { ReglaDeDocumentoRegistrado } from './reglas/libro-de-compras-registrado.js';
import {
  ReglaDeMovimientoAnulado,
  ReglaDeMovimientoEliminado,
  ReglaDeTransferenciaAnulada,
} from './reglas/bancos-bajas.js';
import {
  ReglaDeMovimientoCorregido,
  ReglaDeMovimientoReclasificado,
  ReglaDeMovimientoRegistrado,
} from './reglas/bancos-movimientos.js';
import { ReglaDeTransferenciaRegistrada } from './reglas/bancos-transferencias.js';

const reglasDeBancos = (): ReglaDeHecho[] => [
  new ReglaDeMovimientoRegistrado(),
  new ReglaDeMovimientoCorregido(),
  new ReglaDeMovimientoReclasificado(),
  new ReglaDeMovimientoAnulado(),
  new ReglaDeMovimientoEliminado(),
  new ReglaDeTransferenciaRegistrada(),
  new ReglaDeTransferenciaAnulada(),
];

/** Todas las reglas que Contabilidad sabe aplicar hoy (Libro de compras, Cuentas por pagar y Bancos; Caja chica, Cuentas por liquidar y Activos fijos llegan con CT-11). */
export function catalogoDeReglasDeContabilizacion(): CatalogoDeReglas {
  return new CatalogoDeReglas([
    new ReglaDeDocumentoRegistrado(),
    new ReglaDeDocumentoAnulado(),
    new ReglaDeDocumentoEliminado(),
    new ReglaDeDocumentoPorPagarSinPartida(),
    new ReglaDePagoRegistrado(),
    new ReglaDePagoReaplicado(),
    new ReglaDePagoAnulado(),
    new ReglaDeAjusteRegistrado(),
    new ReglaDeAjusteAnulado(),
    new ReglaDeReintegroRegistrado(),
    new ReglaDeReintegroAnulado(),
    new ReglaDeRetiroRegistrado(),
    new ReglaDeRetiroAnulado(),
    new ReglaDeRetiroLiquidado(),
    new ReglaDeRetiroReabierto(),
    ...reglasDeBancos(),
  ]);
}
