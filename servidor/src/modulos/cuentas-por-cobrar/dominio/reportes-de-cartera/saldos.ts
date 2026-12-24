import { diasEntre, sumarDias } from '../vencimiento.js';
import {
  cobradoDeMas,
  devueltoDeCheques,
  esCargoPorCobrar,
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
  /** La parte de lo por cobrar que es «Devuelto de cheques rechazados»; no se resta de nada. */
  devueltoDeChequesCentavos: number;
  /** `acreedor` si la empresa le debe al cliente. */
  posicion: 'deudor' | 'acreedor';
}

/** Saldos por cliente (§14.2): por cobrar, vencido y a favor, con deudores y acreedores totalizados por separado. */
export function armarSaldosPorCliente(cartera: CarteraAlCorte, corte: string) {
  const filas: FilaDeSaldoPorCliente[] = porClienteYClase(cartera).map((grupo) => {
    const { clienteId, clienteNombre, nit, clase, documentos } = grupo;
    const porCobrarCentavos = saldoPorCobrar(grupo);
    const aFavorCentavos = saldoAFavor(grupo);
    const vencidoCentavos = sumar(documentos.filter(esCargoPorCobrar), ({ vencimiento, saldoCentavos }) =>
      vencimiento !== null && vencimiento < corte ? saldoCentavos : 0,
    );
    const netoCentavos = porCobrarCentavos - aFavorCentavos;
    const posicion = netoCentavos < 0 ? 'acreedor' : 'deudor';
    const datos = { clienteId, clienteNombre, nit, clase, porCobrarCentavos, vencidoCentavos };
    const devueltoDeChequesCentavos = devueltoDeCheques(documentos);
    return { ...datos, aFavorCentavos, netoCentavos, devueltoDeChequesCentavos, posicion };
  });
  return { filas, totales: totalesDe(filas, cartera), cobradoDeMas: cobradoDeMas(cartera) };
}

function totalesDe(filas: FilaDeSaldoPorCliente[], { documentos }: CarteraAlCorte) {
  return {
    porCobrarCentavos: sumar(filas, (f) => f.porCobrarCentavos),
    vencidoCentavos: sumar(filas, (f) => f.vencidoCentavos),
    aFavorCentavos: sumar(filas, (f) => f.aFavorCentavos),
    netoCentavos: sumar(filas, (f) => f.netoCentavos),
    devueltoDeChequesCentavos: sumar(filas, (f) => f.devueltoDeChequesCentavos),
    deudoresCentavos: sumar(filas, (f) => Math.max(f.netoCentavos, 0)),
    acreedoresCentavos: sumar(filas, (f) => Math.max(-f.netoCentavos, 0)),
    /** La parte de lo por cobrar que viene de saldos iniciales, para conciliar (§24.8-J). */
    deSaldosInicialesCentavos: sumar(documentos.filter(esCargoPorCobrar), (d) =>
      d.esSaldoInicial ? d.saldoCentavos : 0,
    ),
  };
}

/** Los cargos con saldo que vencen entre el corte y los próximos `dias`, del más próximo al más lejano. */
export function armarPorVencer(cartera: CarteraAlCorte, { corte, dias }: { corte: string; dias: number }) {
  const hasta = sumarDias(corte, dias);
  const documentos = cartera.documentos
    .filter((d) => esCargoPorCobrar(d) && d.vencimiento !== null && d.vencimiento >= corte && d.vencimiento <= hasta)
    .sort(
      (a, b) => a.vencimiento!.localeCompare(b.vencimiento!) || a.clienteNombre.localeCompare(b.clienteNombre, 'es'),
    )
    .map((d) => ({ ...d, diasParaVencer: diasEntre(corte, d.vencimiento!) }));
  return { hasta, documentos, totalCentavos: sumar(documentos, (d) => d.saldoCentavos) };
}
