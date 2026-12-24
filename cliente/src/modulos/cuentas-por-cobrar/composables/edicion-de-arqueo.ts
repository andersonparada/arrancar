import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ArqueoSolicitado } from '../servicios/tipos-de-caja';

type Campo = string | null;
/** Lo que entrega `CampoNumero`. */
type Unidades = Campo | number;

/** Billetes y monedas de quetzales, de la más grande a la más chica. */
export const DENOMINACIONES = [
  '200.00',
  '100.00',
  '50.00',
  '20.00',
  '10.00',
  '5.00',
  '1.00',
  '0.50',
  '0.25',
  '0.10',
  '0.05',
  '0.01',
] as const;

export interface ChequeContado {
  numero: string;
  banco: string;
  monto: Campo;
}

/** Lo que cuenta la persona al arquear. */
export interface EdicionDeArqueo {
  /** Por denominación: cuántos billetes o monedas hay. */
  cantidades: Record<string, Unidades>;
  cheques: ChequeContado[];
  /** Por medio de pago que no es efectivo ni cheque: lo que declara la persona. */
  otrosMedios: Record<string, Campo>;
  motivoDeDiferencia: string;
}

export const edicionDeArqueo = (): EdicionDeArqueo => ({
  cantidades: {},
  cheques: [],
  otrosMedios: {},
  motivoDeDiferencia: '',
});

/** Cuántas piezas se escribieron: vacío es cero; `null` si no es un entero de cero en adelante. */
export function unidadesDe(valor: Unidades | undefined): number | null {
  const texto = textoDeEdicion(valor).trim();
  if (texto === '') return 0;
  return /^\d{1,7}$/.test(texto) ? Number(texto) : null;
}

/** Lo contado en efectivo en centavos; una cantidad inválida cuenta como cero (la señala `faltantesDelArqueo`). */
export function efectivoContado(edicion: EdicionDeArqueo): number {
  return DENOMINACIONES.reduce(
    (suma, denominacion) => suma + (aCentavos(denominacion) ?? 0) * (unidadesDe(edicion.cantidades[denominacion]) ?? 0),
    0,
  );
}

/** Lo que suman los cheques escritos, en centavos. */
export const chequesContados = (edicion: EdicionDeArqueo): number =>
  edicion.cheques.reduce((suma, cheque) => suma + (aCentavos(textoDeEdicion(cheque.monto)) ?? 0), 0);

/** La diferencia (contado menos esperado): su monto sin signo y si cuadra, falta o sobra; vacía si no se conoce lo esperado. */
export function diferenciaDelConteo(
  contadoEnCentavos: number,
  esperado: string | null,
): { monto: string; tipo: 'cuadra' | 'faltante' | 'sobrante' } | null {
  const esperadoEnCentavos = esperado === null ? null : aCentavos(esperado);
  if (esperadoEnCentavos === null) return null;
  const diferencia = contadoEnCentavos - esperadoEnCentavos;
  const tipo = diferencia === 0 ? 'cuadra' : diferencia < 0 ? 'faltante' : 'sobrante';
  return { monto: centavosATexto(Math.abs(diferencia)), tipo };
}

function faltanteDelCheque(cheque: ChequeContado): string | null {
  const malEscrito = errorDeMonto(cheque.monto);
  if (malEscrito) return `monto: ${malEscrito}`;
  const monto = aCentavos(textoDeEdicion(cheque.monto));
  if (cheque.numero.trim() && cheque.banco.trim() && monto !== null && monto > 0) return null;
  return 'lleva número, banco y un monto mayor que cero.';
}

/** El primer cheque que no está listo, con su número: así se sabe cuál corregir. */
function faltantesDeCheques(cheques: ChequeContado[]): string | null {
  for (const [posicion, cheque] of cheques.entries()) {
    const falta = faltanteDelCheque(cheque);
    if (falta) return `Cheque ${posicion + 1}, ${falta}`;
  }
  return null;
}

const hayCantidadMala = (edicion: EdicionDeArqueo): boolean =>
  Object.values(edicion.cantidades).some((valor) => unidadesDe(valor) === null);

const hayOtroMedioMalo = (edicion: EdicionDeArqueo): boolean =>
  Object.values(edicion.otrosMedios).some((valor) => errorDeMonto(valor) !== null);

/** Alguna cifra del conteo no se puede leer tal como está escrita: así no se muestra ningún total. */
export const conteoMalEscrito = (edicion: EdicionDeArqueo): boolean =>
  hayCantidadMala(edicion) ||
  hayOtroMedioMalo(edicion) ||
  edicion.cheques.some((cheque) => errorDeMonto(cheque.monto) !== null);

/** Lo que falta escribir antes de enviar, por campo; vacío si está completo. */
export function faltantesDelArqueo(edicion: EdicionDeArqueo): Record<string, string> {
  const faltantes: Record<string, string> = {};
  if (hayCantidadMala(edicion)) {
    faltantes.conteo = 'Revise las cantidades marcadas: son piezas enteras, sin signo menos ni decimales.';
  }
  const cheques = faltantesDeCheques(edicion.cheques);
  if (cheques) faltantes.cheques = cheques;
  if (hayOtroMedioMalo(edicion)) {
    faltantes.otrosMedios = 'Revise los montos marcados: sin signo menos y con dos decimales como máximo.';
  }
  return faltantes;
}

/** El cuerpo de registrar: solo las denominaciones y los medios con algo escrito. */
export function cuerpoDelArqueo(edicion: EdicionDeArqueo, clase: ArqueoSolicitado['clase']): ArqueoSolicitado {
  return {
    clase,
    conteo: DENOMINACIONES.map((denominacion) => ({
      denominacion,
      cantidad: unidadesDe(edicion.cantidades[denominacion]) ?? 0,
    })).filter(({ cantidad }) => cantidad > 0),
    cheques: edicion.cheques.map((cheque) => ({
      numero: cheque.numero.trim(),
      banco: cheque.banco.trim(),
      monto: textoDeEdicion(cheque.monto).trim(),
    })),
    otrosMedios: Object.entries(edicion.otrosMedios)
      .map(([medioId, monto]) => ({ medioId, monto: textoDeEdicion(monto).trim() }))
      .filter(({ monto }) => monto !== ''),
    motivoDeDiferencia: textoONulo(edicion.motivoDeDiferencia),
  };
}
