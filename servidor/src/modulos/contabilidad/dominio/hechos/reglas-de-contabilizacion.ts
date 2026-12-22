import { ReglaDeActivoDadoDeBaja, ReglaDeActivoVendido, ReglaDeBajaAnulada } from './reglas/activos-fijos-bajas.js';
import {
  ReglaDeActivoCapitalizado,
  ReglaDeActivoDevueltoAConstruccion,
  ReglaDeActivoPuestoEnUso,
  ReglaDeCostoAnulado,
  ReglaDeMejoraCapitalizada,
} from './reglas/activos-fijos-costos.js';
import { ReglaDeDepreciacionCerrada, ReglaDeDepreciacionReabierta } from './reglas/activos-fijos-depreciacion.js';
import { ReglaDeActivosFijosSinPartida } from './reglas/activos-fijos-sin-partida.js';
import { ReglaDeAsignacionAnulada, ReglaDeCostoAsignado } from './reglas/cultivos-asignaciones.js';
import {
  ReglaDeAjusteDeDivisionAVariacion,
  ReglaDeAjusteDeDivisionDesdeVariacion,
} from './reglas/cultivos-ajustes-de-division.js';
import { ReglaDeCargoDeDepreciacionAnulado, ReglaDeDepreciacionCargada } from './reglas/cultivos-depreciacion.js';
import { ReglaDeJornalesAnulados, ReglaDeJornalesDevengados } from './reglas/cultivos-jornales.js';
import { ReglaDePerdidaAnulada, ReglaDePerdidaRegistrada } from './reglas/cultivos-perdidas.js';
import { ReglaDeRentaEnEspecieAnulada, ReglaDeRentaEnEspecieDevengada } from './reglas/cultivos-renta-en-especie.js';
import { ReglaDeRepartoAnulado, ReglaDeRepartoRegistrado } from './reglas/cultivos-repartos.js';
import { ReglaDeComprobanteAsignado, ReglaDeComprobanteQuitado } from './reglas/caja-chica-comprobantes.js';
import {
  ReglaDeCajaChicaSinPartida,
  ReglaDeCambioDeMontoAnulado,
  ReglaDeFondoAbierto,
  ReglaDeFondoCerrado,
  ReglaDeMontoDelFondoCambiado,
} from './reglas/caja-chica-fondos.js';
import {
  ReglaDeArqueoAnulado,
  ReglaDeArqueoRegistrado,
  ReglaDeReposicionAnulada,
  ReglaDeReposicionRegistrada,
} from './reglas/caja-chica-reposiciones.js';
import { ReglaDeAnticipoAnulado, ReglaDeAnticipoEntregado } from './reglas/cuentas-por-liquidar-anticipos.js';
import { ReglaDeGastoAsignado, ReglaDeGastoQuitado } from './reglas/cuentas-por-liquidar-gastos.js';
import { ReglaDeAnticipoLiquidado, ReglaDeAnticipoReabierto } from './reglas/cuentas-por-liquidar-liquidacion.js';
import { ReglaDeCierreCambiarioAnulado, ReglaDeCierreCambiarioRegistrado } from './reglas/multimoneda-cierre.js';
import { ReglaDePlanillaAnulada, ReglaDePlanillaAprobada } from './reglas/planilla-aprobada.js';
import {
  ReglaDeDeclaracionPagada,
  ReglaDeIsrRetenidoPagado,
  ReglaDePagoDeDeclaracionAnulado,
  ReglaDePagoDeIsrAnulado,
} from './reglas/planilla-declaraciones.js';
import { ReglaDeAbonoDePlanillaAnulado, ReglaDeAbonoDePlanillaRegistrado } from './reglas/planilla-abonos.js';
import { ReglaDeDeudaPorDanosAnulada, ReglaDeDeudaPorDanosRegistrada } from './reglas/planilla-deudas.js';
import { ReglaDeCondonacionDePlanillaRegistrada } from './reglas/planilla-condonaciones.js';
import {
  ReglaDeReintegroDePlanillaAnulado,
  ReglaDeReintegroDePlanillaRegistrado,
} from './reglas/planilla-reintegros.js';
import { ReglaDeAnticipoDePlanillaAnulado, ReglaDeAnticipoDePlanillaPagado } from './reglas/planilla-anticipos.js';
import {
  ReglaDePagoDePlanillaAnulado,
  ReglaDePagoDePlanillaRegistrado,
  ReglaDeRetiroDePlanillaAbierto,
  ReglaDeRetiroDePlanillaAnulado,
  ReglaDeRetiroDePlanillaLiquidado,
} from './reglas/planilla-pagos.js';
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
import type { ReglaDeHecho } from './plan-de-hecho.js';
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

/** Todas las reglas que Contabilidad sabe aplicar hoy (Libro de compras, Cuentas por pagar, Bancos, Caja chica, Cuentas por liquidar, Activos fijos, Multimoneda, Planilla y Cultivos). */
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
    ...reglasDeRetiros(),
    ...reglasDeCajaChica(),
    ...reglasDeCuentasPorLiquidar(),
    ...reglasDeActivosFijos(),
    new ReglaDeCierreCambiarioRegistrado(),
    new ReglaDeCierreCambiarioAnulado(),
    ...reglasDeBancos(),
    ...reglasDePlanilla(),
    ...reglasDeCultivos(),
  ]);
}

function reglasDeCultivos(): ReglaDeHecho[] {
  return [
    new ReglaDeJornalesDevengados(),
    new ReglaDeJornalesAnulados(),
    new ReglaDeDepreciacionCargada(),
    new ReglaDeCargoDeDepreciacionAnulado(),
    new ReglaDeCostoAsignado(),
    new ReglaDeAsignacionAnulada(),
    new ReglaDeRepartoRegistrado(),
    new ReglaDeRepartoAnulado(),
    new ReglaDeRentaEnEspecieDevengada(),
    new ReglaDeRentaEnEspecieAnulada(),
    new ReglaDePerdidaRegistrada(),
    new ReglaDePerdidaAnulada(),
    new ReglaDeAjusteDeDivisionAVariacion(),
    new ReglaDeAjusteDeDivisionDesdeVariacion(),
  ];
}

function reglasDeRetiros(): ReglaDeHecho[] {
  return [
    new ReglaDeRetiroRegistrado(),
    new ReglaDeRetiroAnulado(),
    new ReglaDeRetiroLiquidado(),
    new ReglaDeRetiroReabierto(),
  ];
}

function reglasDePlanilla(): ReglaDeHecho[] {
  return [
    new ReglaDePlanillaAprobada(),
    new ReglaDePlanillaAnulada(),
    new ReglaDePagoDePlanillaRegistrado(),
    new ReglaDePagoDePlanillaAnulado(),
    new ReglaDeRetiroDePlanillaAbierto(),
    new ReglaDeRetiroDePlanillaLiquidado(),
    new ReglaDeRetiroDePlanillaAnulado(),
    new ReglaDeDeclaracionPagada(),
    new ReglaDePagoDeDeclaracionAnulado(),
    new ReglaDeIsrRetenidoPagado(),
    new ReglaDePagoDeIsrAnulado(),
    new ReglaDeAnticipoDePlanillaPagado(),
    new ReglaDeAnticipoDePlanillaAnulado(),
    new ReglaDeAbonoDePlanillaRegistrado(),
    new ReglaDeAbonoDePlanillaAnulado(),
    new ReglaDeReintegroDePlanillaRegistrado(),
    new ReglaDeReintegroDePlanillaAnulado(),
    new ReglaDeCondonacionDePlanillaRegistrada(),
    new ReglaDeDeudaPorDanosRegistrada(),
    new ReglaDeDeudaPorDanosAnulada(),
  ];
}

function reglasDeCajaChica(): ReglaDeHecho[] {
  return [
    new ReglaDeFondoAbierto(),
    new ReglaDeMontoDelFondoCambiado(),
    new ReglaDeCambioDeMontoAnulado(),
    new ReglaDeFondoCerrado(),
    new ReglaDeCajaChicaSinPartida(),
    new ReglaDeComprobanteAsignado(),
    new ReglaDeComprobanteQuitado(),
    new ReglaDeReposicionRegistrada(),
    new ReglaDeReposicionAnulada(),
    new ReglaDeArqueoRegistrado(),
    new ReglaDeArqueoAnulado(),
  ];
}

function reglasDeCuentasPorLiquidar(): ReglaDeHecho[] {
  return [
    new ReglaDeAnticipoEntregado(),
    new ReglaDeAnticipoAnulado(),
    new ReglaDeAnticipoLiquidado(),
    new ReglaDeAnticipoReabierto(),
    new ReglaDeGastoAsignado(),
    new ReglaDeGastoQuitado(),
  ];
}

function reglasDeActivosFijos(): ReglaDeHecho[] {
  return [
    new ReglaDeActivoCapitalizado(),
    new ReglaDeCostoAnulado(),
    new ReglaDeActivoPuestoEnUso(),
    new ReglaDeActivoDevueltoAConstruccion(),
    new ReglaDeMejoraCapitalizada(),
    new ReglaDeActivoDadoDeBaja(),
    new ReglaDeActivoVendido(),
    new ReglaDeBajaAnulada(),
    new ReglaDeDepreciacionCerrada(),
    new ReglaDeDepreciacionReabierta(),
    new ReglaDeActivosFijosSinPartida(),
  ];
}
