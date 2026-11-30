import { aCentavos, deCentavos } from '../comunes/dinero';

/**
 * El criterio de lo que se registra, único para la barra de marcados y para la ventana «Registrar»: un DTE anulado en
 * la SAT no se registra y una nota de crédito resta.
 */
export const esNotaDeCredito = (tipoDte: string): boolean => tipoDte === 'NCRE';

/** Las notas corrigen una factura: el servidor exige que se escoja. */
export const esNotaDelDte = (tipoDte: string): boolean => ['NCRE', 'NDEB', 'NABN'].includes(tipoDte);

/** Un DTE anulado en la SAT no se puede registrar; lo demás lo decide el servidor. */
export const seRegistraSegunLaSat = (estadoSat: string): boolean => estadoSat !== 'anulado';

/** El monto en centavos con el signo del documento: una nota de crédito resta aunque llegue en positivo o negativo. */
export function centavosConSigno(monto: string, tipoDte: string): number {
  const centavos = aCentavos(monto) ?? 0;
  return esNotaDeCredito(tipoDte) ? -Math.abs(centavos) : centavos;
}

/** Suma con signo, como texto con dos decimales. */
export const totalConSigno = (documentos: readonly { total: string; tipoDte: string }[]): string =>
  deCentavos(documentos.reduce((suma, { total, tipoDte }) => suma + centavosConSigno(total, tipoDte), 0));

/** El IVA en centavos con el signo del documento, igual que el total: la nota de crédito resta. */
export const ivaConSigno = (documentos: readonly { iva: string; tipoDte: string }[]): string =>
  deCentavos(documentos.reduce((suma, { iva, tipoDte }) => suma + centavosConSigno(iva, tipoDte), 0));
