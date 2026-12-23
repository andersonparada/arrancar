import { diasEntre } from '../vencimiento.js';
import {
  cobradoDeMas,
  esCargoCobradoDeMas,
  sumar,
  type CarteraAlCorte,
  type ClaseDeCartera,
  type ClienteDeCartera,
  type CobroDadoDeBaja,
} from './cartera-al-corte.js';

export type OrigenDeSaldoAFavor = 'anticipo' | 'pago_de_mas' | 'nota' | 'cobrado_de_mas';

export interface SaldoAFavor extends ClienteDeCartera {
  clase: ClaseDeCartera;
  origen: OrigenDeSaldoAFavor;
  documento: string;
  fecha: string;
  dias: number;
  montoCentavos: number;
  /** Un recibo o una nota en negativo: hay que revisarlo. */
  porRevisar: boolean;
}

/** Un documento cobrado de más al corte y los recibos anulados después que lo explican. */
export interface DocumentoCobradoDeMas extends ClienteDeCartera {
  tipo: string;
  documento: string;
  montoCentavos: number;
  cobrosAnulados: CobroDadoDeBaja[];
}

function saldosDe({ documentos, recibos }: CarteraAlCorte) {
  const comun = (d: (typeof documentos)[number]) => ({ ...d, documento: d.numero, fecha: d.fechaEmision });
  const notas = documentos
    .filter(({ lado }) => lado === 'abono')
    .map((d) => ({ ...comun(d), origen: 'nota' as const, porRevisar: d.saldoCentavos < 0 }));
  const deMas = documentos.filter(esCargoCobradoDeMas).map((d) => ({
    ...comun(d),
    origen: 'cobrado_de_mas' as const,
    porRevisar: false,
    saldoCentavos: -d.saldoCentavos,
  }));
  const dineros = recibos.map((r) => ({
    ...r,
    origen: r.esAnticipo ? ('anticipo' as const) : ('pago_de_mas' as const),
    documento: r.numero,
    porRevisar: r.saldoCentavos < 0,
  }));
  return [...notas, ...deMas, ...dineros];
}

const filasDe = (cartera: CarteraAlCorte, corte: string): SaldoAFavor[] =>
  saldosDe(cartera)
    .map(({ clienteId, clienteNombre, nit, clase, origen, documento, fecha, porRevisar, saldoCentavos }) => ({
      ...{ clienteId, clienteNombre, nit, clase, origen, documento, fecha, porRevisar },
      dias: diasEntre(fecha, corte),
      montoCentavos: saldoCentavos,
    }))
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre, 'es') || a.fecha.localeCompare(b.fecha));

const detalleDeMas = ({ documentos }: CarteraAlCorte): DocumentoCobradoDeMas[] =>
  documentos.filter(esCargoCobradoDeMas).map((d) => ({
    ...{ clienteId: d.clienteId, clienteNombre: d.clienteNombre, nit: d.nit, tipo: d.tipo, documento: d.numero },
    montoCentavos: -d.saldoCentavos,
    cobrosAnulados: d.cobrosDadosDeBajaDespues,
  }));

/**
 * Anticipos, pagos de más, notas sin aplicar y documentos cobrados de más, con su antigüedad, y el total por clase
 * (§24.8-I). Nada de esto se compensa con lo que el cliente debe.
 */
export function armarSaldosAFavor(cartera: CarteraAlCorte, corte: string) {
  const filas = filasDe(cartera, corte);
  const deLaClase = (clase: ClaseDeCartera) => sumar(filas, (f) => (f.clase === clase ? f.montoCentavos : 0));
  return {
    filas,
    cobradoDeMas: cobradoDeMas(cartera),
    detalleDeMas: detalleDeMas(cartera),
    totales: {
      formalCentavos: deLaClase('formal'),
      controlCentavos: deLaClase('control'),
      totalCentavos: sumar(filas, (f) => f.montoCentavos),
    },
  };
}
