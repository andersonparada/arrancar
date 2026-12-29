/** Convierte lo previsto que falta en pagos, en actividad para los impuestos y en las preguntas pendientes. */
import { desplazarMes } from '../meses.js';
import type { DatosDelDinero } from './entrada.js';
import { ventasSinDocumento, type VentaGravada } from './hechos.js';
import { actividadEnCero, type Actividad } from './impuestos.js';
import type { Pieza, RubroDelDinero } from './previsto.js';
import type { SentidoDelDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';

export interface PrevistoEnDinero {
  pieza: Pieza;
  rubro: RubroDelDinero;
  sentido: SentidoDelDinero;
  /** Sin IVA y con él. */
  base: number;
  ivaCentavos: number;
}

export interface PrevistoRepartido {
  /** Lo que se suma, con su mes de pago. */
  pagos: Array<PrevistoEnDinero & { mesDePago: string }>;
  porResponder: PrevistoEnDinero[];
  sinConfirmar: PrevistoEnDinero[];
}

const sentidoDe = ({ mide, sentido }: RubroDelDinero): SentidoDelDinero => {
  if (mide === 'ingreso') return 'entra';
  return mide === 'solo_dinero' ? (sentido ?? 'sale') : 'sale';
};

/** El IVA se suma solo en régimen general y si el rubro paga IVA; en los demás, se escribe ya con él. */
function llevaIva(rubro: RubroDelDinero, datos: DatosDelDinero): boolean {
  const general = datos.impuestos?.regimen?.iva === 'general';
  return general && rubro.pagaIva && rubro.mide !== 'solo_dinero' && !rubro.esDePlanilla;
}

function enDinero(pieza: Pieza, rubro: RubroDelDinero, datos: DatosDelDinero): PrevistoEnDinero {
  const tasa = datos.impuestos?.tasas.iva ?? 0;
  const ivaCentavos = llevaIva(rubro, datos) ? Math.round((pieza.pendiente * tasa) / 100) : 0;
  return { pieza, rubro, sentido: sentidoDe(rubro), base: pieza.pendiente, ivaCentavos };
}

const posterior = (a: string, b: string) => (a > b ? a : b);

/** Un gasto atrasado se supone; un cobro atrasado, no: queda sin confirmar y no suma. */
export function repartirPrevisto(piezas: readonly Pieza[], datos: DatosDelDinero): PrevistoRepartido {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const rubros = new Map(datos.rubros.map((rubro) => [rubro.id, rubro]));
  const reparto: PrevistoRepartido = { pagos: [], porResponder: [], sinConfirmar: [] };
  for (const pieza of piezas) {
    const rubro = rubros.get(pieza.rubroId);
    if (!rubro?.mueveDinero) continue;
    const previsto = enDinero(pieza, rubro, datos);
    const atrasado = pieza.mes < mesActual;
    if (atrasado && previsto.sentido === 'entra') {
      reparto.sinConfirmar.push(previsto);
      continue;
    }
    if (atrasado) reparto.porResponder.push(previsto);
    const mesDePago = posterior(desplazarMes(pieza.mes, pieza.mesesParaPagar), mesActual);
    reparto.pagos.push({ ...previsto, mesDePago });
  }
  return reparto;
}

function sumarPrevisto(actividad: Actividad, previsto: PrevistoEnDinero): void {
  const { rubro, base, ivaCentavos } = previsto;
  if (rubro.mide === 'solo_dinero' || rubro.esDePlanilla) return;
  if (rubro.mide !== 'ingreso') {
    actividad.ivaCredito += ivaCentavos;
    return;
  }
  actividad.ventasBase += base;
  actividad.ivaDebito += ivaCentavos;
  actividad.ventasTotal += base + ivaCentavos;
}

function sumarVenta(actividad: Actividad, venta: VentaGravada): void {
  actividad.ventasBase += venta.baseCentavos;
  actividad.ventasTotal += venta.totalCentavos;
  actividad.ivaDebito += venta.ivaCentavos;
  actividad.exportacion += venta.exportacionCentavos;
}

/**
 * La actividad de cada mes: ventas y retenciones que ya ocurrieron, crédito de compras, lo cobrado sin documento y lo
 * previsto que falta.
 */
export function actividadPorMes(reparto: PrevistoRepartido, datos: DatosDelDinero): (mes: string) => Actividad {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const porMes = new Map<string, Actividad>();
  const de = (mes: string) => porMes.get(mes) ?? porMes.set(mes, actividadEnCero()).get(mes)!;
  for (const [mes, centavos] of datos.creditoPorMes) de(mes).ivaCredito += centavos;
  const vendido = datos.aportes.flatMap((a) => a.hechos ?? []).filter((h) => h.clase === 'venta');
  for (const venta of [...vendido, ...ventasSinDocumento(datos)]) sumarVenta(de(venta.mes), venta);
  for (const retencion of datos.aportes.flatMap((a) => a.retencionesQueNosHacen ?? [])) {
    de(retencion.mes)[retencion.impuesto === 'iva' ? 'retencionIva' : 'retencionIsr'] += retencion.centavos;
  }
  for (const previsto of reparto.pagos) sumarPrevisto(de(posterior(previsto.pieza.mes, mesActual)), previsto);
  return de;
}
