import { ReglaDeActivoDadoDeBaja, ReglaDeActivoVendido, ReglaDeBajaAnulada } from './reglas/activos-fijos-bajas.js';
import {
  ReglaDeActivoCapitalizado,
  ReglaDeActivoDevueltoAConstruccion,
  ReglaDeActivoPuestoEnUso,
  ReglaDeCostoAnulado,
} from './reglas/activos-fijos-costos.js';
import {
  ReglaDeConceptoCompletado,
  ReglaDeLineaDescartada,
  ReglaDeLineaDevuelta,
} from './reglas/activos-fijos-salidas.js';
import { ReglaDeMejoraAnulada, ReglaDeMejoraCapitalizada } from './reglas/activos-fijos-mejoras.js';
import { ReglaDeDepreciacionCerrada, ReglaDeDepreciacionReabierta } from './reglas/activos-fijos-depreciacion.js';
import { ReglaDeActivosFijosSinPartida } from './reglas/activos-fijos-sin-partida.js';
import { reglasDeCultivosYProduccion } from './reglas/produccion.js';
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
import { ReglaDeVentaAnulada, ReglaDeVentaEntregada, ReglaDeVentaRegistrada } from './reglas/ventas-de-control.js';
import {
  ReglaDeAjusteDeConteoRegistrado,
  ReglaDeDepositoRegistrado,
  ReglaDeSalidaRegistrada,
} from './reglas/dinero-guardado.js';
import { ReglaDeDineroGuardadoAnulado } from './reglas/dinero-guardado-anulado.js';
import { ReglaDeDocumentoDeVentaDeBaja, ReglaDeDocumentoDeVentaRegistrado } from './reglas/ventas-del-libro.js';
import {
  ReglaDeDevolucionDeVentaRegistrada,
  ReglaDeDevolucionDeVentasAnulada,
  ReglaDeSaldoDevuelto,
} from './reglas/ventas-devoluciones.js';
import { ReglaDeVentasSinRegla } from './reglas/ventas-sin-regla.js';
import { ReglaDeCobroAnulado, ReglaDeCobroRegistrado } from './reglas/cobros.js';
import { ReglaDeRetencionDesaplicada, ReglaDeSaldoAplicado, ReglaDeSaldoDesaplicado } from './reglas/cobros-saldos.js';
import { reglasDePlanilla } from './reglas-de-planilla.js';
import { reglasDeInventarios } from './reglas/inventarios-catalogo.js';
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
import { ReglaDeMarcaDeInventarioCambiada } from './reglas/libro-de-compras-marca.js';
import {
  ReglaDeMovimientoAnulado,
  ReglaDeMovimientoEliminado,
  ReglaDeChequePosfechadoAnulado,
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
  new ReglaDeChequePosfechadoAnulado(),
  new ReglaDeTransferenciaRegistrada(),
  new ReglaDeTransferenciaAnulada(),
];

/** Todas las reglas que Contabilidad sabe aplicar hoy (Libro de compras, Cuentas por pagar, Bancos, Caja chica, Cuentas por liquidar, Activos fijos, Multimoneda, Planilla, Cultivos, Inventarios, Ventas y cobros y Libro de ventas). */
export function catalogoDeReglasDeContabilizacion(): CatalogoDeReglas {
  return new CatalogoDeReglas([
    new ReglaDeDocumentoRegistrado(),
    new ReglaDeMarcaDeInventarioCambiada(),
    new ReglaDeDocumentoAnulado(),
    new ReglaDeDocumentoEliminado(),
    new ReglaDeDocumentoPorPagarSinPartida(),
    new ReglaDePagoRegistrado(),
    new ReglaDePagoReaplicado(),
    new ReglaDePagoAnulado(),
    new ReglaDeAjusteRegistrado(),
    new ReglaDeAjusteAnulado(),
    ...reglasDeReintegros(),
    ...reglasDeRetiros(),
    ...reglasDeCajaChica(),
    ...reglasDeCuentasPorLiquidar(),
    ...reglasDeActivosFijos(),
    ...reglasDeMultimoneda(),
    ...reglasDeBancos(),
    ...reglasDePlanilla(),
    ...reglasDeCultivosYProduccion(),
    ...reglasDeInventarios(),
    ...reglasDeVentas(),
  ]);
}

const reglasDeReintegros = () => [new ReglaDeReintegroRegistrado(), new ReglaDeReintegroAnulado()];

function reglasDeVentas(): ReglaDeHecho[] {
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
  new ReglaDeAjusteDeConteoRegistrado(),
  new ReglaDeDineroGuardadoAnulado(),
];

const reglasDelLibroDeVentas = () => [new ReglaDeDocumentoDeVentaRegistrado(), new ReglaDeDocumentoDeVentaDeBaja()];

const reglasDeVentaSinFactura = () => [
  new ReglaDeVentaRegistrada(),
  new ReglaDeVentaEntregada(),
  new ReglaDeVentaAnulada(),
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

const reglasDeMultimoneda = () => [new ReglaDeCierreCambiarioRegistrado(), new ReglaDeCierreCambiarioAnulado()];

function reglasDeRetiros(): ReglaDeHecho[] {
  return [
    new ReglaDeRetiroRegistrado(),
    new ReglaDeRetiroAnulado(),
    new ReglaDeRetiroLiquidado(),
    new ReglaDeRetiroReabierto(),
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
    new ReglaDeLineaDescartada(),
    new ReglaDeLineaDevuelta(),
    new ReglaDeConceptoCompletado(),
    new ReglaDeActivoPuestoEnUso(),
    new ReglaDeActivoDevueltoAConstruccion(),
    new ReglaDeMejoraCapitalizada(),
    new ReglaDeMejoraAnulada(),
    new ReglaDeActivoDadoDeBaja(),
    new ReglaDeActivoVendido(),
    new ReglaDeBajaAnulada(),
    new ReglaDeDepreciacionCerrada(),
    new ReglaDeDepreciacionReabierta(),
    new ReglaDeActivosFijosSinPartida(),
  ];
}
