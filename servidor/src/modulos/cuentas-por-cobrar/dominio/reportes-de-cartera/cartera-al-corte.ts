import { esDevolucionPorCobrar } from '../clase-del-cargo.js';

/** La cartera de una empresa a una fecha de corte, tal como la leen los reportes. Dinero en centavos. */

export const CLASES_DE_CARTERA = ['formal', 'control'] as const;
export type ClaseDeCartera = (typeof CLASES_DE_CARTERA)[number];
export const FILTROS_DE_CLASE = ['todas', ...CLASES_DE_CARTERA] as const;
export type FiltroDeClase = (typeof FILTROS_DE_CLASE)[number];

export interface ClienteDeCartera {
  clienteId: string;
  clienteNombre: string;
  /** Nulo si el cliente no tiene NIT: en los reportes sale por su nombre. */
  nit: string | null;
}

/** Un recibo que contaba al corte y se anuló o rechazó después. */
export interface CobroDadoDeBaja {
  numero: string;
  fechaDeBaja: string;
}

/**
 * Un documento con saldo al corte: un cargo (lo que falta cobrar) o una nota sin aplicar (lo que queda libre). Un saldo
 * negativo nunca se oculta: el cargo quedó cobrado de más a esa fecha.
 */
export interface DocumentoAlCorte extends ClienteDeCartera {
  id: string;
  lado: 'cargo' | 'abono';
  clase: ClaseDeCartera;
  esSaldoInicial: boolean;
  tipo: string;
  numero: string;
  fechaEmision: string;
  vencimiento: string | null;
  totalCentavos: number;
  saldoCentavos: number;
  /** La fecha del último abono del cliente a este cargo, al corte. */
  ultimoAbono: string | null;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  /** Solo en un cargo cobrado de más: los recibos que cuentan al corte y se dieron de baja después. */
  cobrosDadosDeBajaDespues: CobroDadoDeBaja[];
}

/** Un recibo con dinero del cliente sin aplicar ni devolver al corte. */
export interface ReciboAlCorte extends ClienteDeCartera {
  id: string;
  clase: ClaseDeCartera;
  numero: string;
  fecha: string;
  saldoCentavos: number;
  esAnticipo: boolean;
}

export interface CarteraAlCorte {
  documentos: DocumentoAlCorte[];
  recibos: ReciboAlCorte[];
}

/** Lo que un filtro de clase deja fuera: todo total filtrado lo imprime (S-12). */
export interface Excluido {
  porCobrarCentavos: number;
  aFavorCentavos: number;
}

export const sumar = <T>(filas: readonly T[], monto: (fila: T) => number): number =>
  filas.reduce((total, fila) => total + monto(fila), 0);

export const esDeLaClase = (filtro: FiltroDeClase, clase: ClaseDeCartera): boolean =>
  filtro === 'todas' || filtro === clase;

/** Un cargo que todavía debe: los tramos, lo vencido y lo por vencer solo cuentan estos. */
export const esCargoPorCobrar = ({ lado, saldoCentavos }: DocumentoAlCorte): boolean =>
  lado === 'cargo' && saldoCentavos > 0;

export const esCargoCobradoDeMas = ({ lado, saldoCentavos }: DocumentoAlCorte): boolean =>
  lado === 'cargo' && saldoCentavos < 0;

export const saldoPorCobrar = ({ documentos }: CarteraAlCorte): number =>
  sumar(documentos.filter(esCargoPorCobrar), ({ saldoCentavos }) => saldoCentavos);

/** Lo de las notas y los recibos, con su signo, más lo cobrado de más de los cargos: no se compensa con lo por cobrar. */
export const saldoAFavor = ({ documentos, recibos }: CarteraAlCorte): number =>
  sumar(documentos, ({ lado, saldoCentavos }) => (lado === 'abono' ? saldoCentavos : 0)) +
  sumar(documentos.filter(esCargoCobradoDeMas), ({ saldoCentavos }) => -saldoCentavos) +
  sumar(recibos, ({ saldoCentavos }) => saldoCentavos);

/** Cuántos documentos están cobrados de más y por cuánto: se avisa en los reportes al corte. */
export function cobradoDeMas({ documentos }: CarteraAlCorte) {
  const deMas = documentos.filter(esCargoCobradoDeMas);
  return { documentos: deMas.length, montoCentavos: sumar(deMas, ({ saldoCentavos }) => -saldoCentavos) };
}

/** La cartera de la clase pedida y cuánto quedó fuera; sin filtro, nada se excluye. */
export function filtrarPorClase(cartera: CarteraAlCorte, filtro: FiltroDeClase) {
  const dentro = <T extends { clase: ClaseDeCartera }>(filas: T[]) => filas.filter((f) => esDeLaClase(filtro, f.clase));
  const fuera = <T extends { clase: ClaseDeCartera }>(filas: T[]) => filas.filter((f) => !esDeLaClase(filtro, f.clase));
  const resto = { documentos: fuera(cartera.documentos), recibos: fuera(cartera.recibos) };
  const excluido: Excluido | null =
    filtro === 'todas' ? null : { porCobrarCentavos: saldoPorCobrar(resto), aFavorCentavos: saldoAFavor(resto) };
  return {
    cartera: { documentos: dentro(cartera.documentos), recibos: dentro(cartera.recibos) },
    resto,
    excluido,
  };
}

/** Las filas agrupadas por cliente y clase, ordenadas por el nombre del cliente. */
export function porClienteYClase(cartera: CarteraAlCorte) {
  const grupos = new Map<string, CarteraAlCorte & ClienteDeCartera & { clase: ClaseDeCartera }>();
  const grupo = ({ clienteId, clienteNombre, nit, clase }: DocumentoAlCorte | ReciboAlCorte) => {
    const llave = `${clienteId}|${clase}`;
    const existente = grupos.get(llave) ?? { clienteId, clienteNombre, nit, clase, documentos: [], recibos: [] };
    grupos.set(llave, existente);
    return existente;
  };
  cartera.documentos.forEach((documento) => grupo(documento).documentos.push(documento));
  cartera.recibos.forEach((recibo) => grupo(recibo).recibos.push(recibo));
  return [...grupos.values()].sort(
    (a, b) => a.clienteNombre.localeCompare(b.clienteNombre, 'es') || a.clase.localeCompare(b.clase),
  );
}

/** Lo por cobrar que es dinero devuelto de cheques rechazados: se muestra aparte para que no se tome por venta. */
export const devueltoDeCheques = (documentos: readonly DocumentoAlCorte[]): number =>
  sumar(
    documentos.filter((documento) => esCargoPorCobrar(documento) && esDevolucionPorCobrar(documento)),
    ({ saldoCentavos }) => saldoCentavos,
  );
