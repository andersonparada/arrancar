import { diasEntre, sumarDias } from '../vencimiento.js';
import {
  porClienteYClase,
  saldoAFavor,
  saldoPorCobrar,
  sumar,
  type CarteraAlCorte,
  type ClaseDeCartera,
  type ClienteDeCartera,
} from './cartera-al-corte.js';

export interface FilaDeSaldoPorCliente extends ClienteDeCartera {
  clase: ClaseDeCartera;
  porCobrarCentavos: number;
  vencidoCentavos: number;
  aFavorCentavos: number;
  netoCentavos: number;
  /** `acreedor` si la empresa le debe al cliente. */
  posicion: 'deudor' | 'acreedor';
}

/** Saldos por cliente (§14.2): por cobrar, vencido y a favor, con deudores y acreedores totalizados por separado. */
export function armarSaldosPorCliente(cartera: CarteraAlCorte, corte: string) {
  const filas: FilaDeSaldoPorCliente[] = porClienteYClase(cartera).map((grupo) => {
    const { clienteId, clienteNombre, nit, clase, documentos } = grupo;
    const porCobrarCentavos = saldoPorCobrar(grupo);
    const aFavorCentavos = saldoAFavor(grupo);
    const vencidoCentavos = sumar(documentos, ({ lado, vencimiento, saldoCentavos }) =>
      lado === 'cargo' && vencimiento !== null && vencimiento < corte ? saldoCentavos : 0,
    );
    const netoCentavos = porCobrarCentavos - aFavorCentavos;
    const posicion = netoCentavos < 0 ? 'acreedor' : 'deudor';
    const datos = { clienteId, clienteNombre, nit, clase, porCobrarCentavos, vencidoCentavos };
    return { ...datos, aFavorCentavos, netoCentavos, posicion };
  });
  return { filas, totales: totalesDe(filas, cartera) };
}

function totalesDe(filas: FilaDeSaldoPorCliente[], { documentos }: CarteraAlCorte) {
  return {
    porCobrarCentavos: sumar(filas, (f) => f.porCobrarCentavos),
    vencidoCentavos: sumar(filas, (f) => f.vencidoCentavos),
    aFavorCentavos: sumar(filas, (f) => f.aFavorCentavos),
    netoCentavos: sumar(filas, (f) => f.netoCentavos),
    deudoresCentavos: sumar(filas, (f) => Math.max(f.netoCentavos, 0)),
    acreedoresCentavos: sumar(filas, (f) => Math.max(-f.netoCentavos, 0)),
    /** La parte de lo por cobrar que viene de saldos iniciales, para conciliar (§24.8-J). */
    deSaldosInicialesCentavos: sumar(documentos, (d) => (d.lado === 'cargo' && d.esSaldoInicial ? d.saldoCentavos : 0)),
  };
}

/** Los cargos con saldo que vencen entre el corte y los próximos `dias`, del más próximo al más lejano. */
export function armarPorVencer(cartera: CarteraAlCorte, { corte, dias }: { corte: string; dias: number }) {
  const hasta = sumarDias(corte, dias);
  const documentos = cartera.documentos
    .filter((d) => d.lado === 'cargo' && d.vencimiento !== null && d.vencimiento >= corte && d.vencimiento <= hasta)
    .sort(
      (a, b) => a.vencimiento!.localeCompare(b.vencimiento!) || a.clienteNombre.localeCompare(b.clienteNombre, 'es'),
    )
    .map((d) => ({ ...d, diasParaVencer: diasEntre(corte, d.vencimiento!) }));
  return { hasta, documentos, totalCentavos: sumar(documentos, (d) => d.saldoCentavos) };
}

export type OrigenDeSaldoAFavor = 'anticipo' | 'pago_de_mas' | 'nota';

export interface SaldoAFavor extends ClienteDeCartera {
  clase: ClaseDeCartera;
  origen: OrigenDeSaldoAFavor;
  documento: string;
  fecha: string;
  dias: number;
  montoCentavos: number;
}

function saldosDe({ documentos, recibos }: CarteraAlCorte) {
  const notas = documentos
    .filter(({ lado }) => lado === 'abono')
    .map((d) => ({ ...d, origen: 'nota' as const, documento: d.numero, fecha: d.fechaEmision }));
  const dineros = recibos.map((r) => ({
    ...r,
    origen: r.esAnticipo ? ('anticipo' as const) : ('pago_de_mas' as const),
    documento: r.numero,
  }));
  return [...notas, ...dineros];
}

/** Anticipos, pagos de más y notas sin aplicar, con su antigüedad, y el total por clase de recibo (§24.8-I). */
export function armarSaldosAFavor(cartera: CarteraAlCorte, corte: string) {
  const filas: SaldoAFavor[] = saldosDe(cartera)
    .map(({ clienteId, clienteNombre, nit, clase, origen, documento, fecha, saldoCentavos }) => ({
      ...{ clienteId, clienteNombre, nit, clase, origen, documento, fecha },
      dias: diasEntre(fecha, corte),
      montoCentavos: saldoCentavos,
    }))
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre, 'es') || a.fecha.localeCompare(b.fecha));
  const deLaClase = (clase: ClaseDeCartera) => sumar(filas, (f) => (f.clase === clase ? f.montoCentavos : 0));
  return {
    filas,
    totales: {
      formalCentavos: deLaClase('formal'),
      controlCentavos: deLaClase('control'),
      totalCentavos: sumar(filas, (f) => f.montoCentavos),
    },
  };
}
