import { CatalogoDeReglas } from './catalogo-de-reglas.js';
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

/** Todas las reglas que Contabilidad sabe aplicar hoy (Libro de compras y Cuentas por pagar; las demás llegan con CT-5 y CT-11). */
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
  ]);
}
