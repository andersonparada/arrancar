import type { CausaDeCastigo } from './causas-de-castigo.js';
import { esDeControl } from './clase-del-cargo.js';
import { etiquetaDe, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import { CargoNoDisponible, FechaDeAplicacionInvalida } from './errores-de-aplicaciones.js';
import {
  CastigoExcedeElSaldo,
  MontoDeCastigoInvalido,
  RecuperacionExcedeElCastigo,
  RecuperacionYaCobrada,
} from './errores-de-castigos.js';

export type ClaseDelCargo = 'formal' | 'control';

/** La baja de un saldo incobrable (§6.9 de cartera). Dinero en centavos. */
export interface Castigo {
  id: string;
  numero: number;
  anioDeNumero: number;
  clienteId: string;
  cargoId: string;
  fecha: string;
  montoCentavos: number;
  causa: CausaDeCastigo;
  motivo: string;
  respaldo: string;
  archivoId: string | null;
  regimenIsr: string;
  estado: 'vigente' | 'anulado';
}

export type CastigoNuevo = Omit<Castigo, 'estado' | 'archivoId'>;

/** Lo que se cobra después de castigar: reabre saldo por su monto. Dinero en centavos. */
export interface Recuperacion {
  id: string;
  castigoId: string;
  fecha: string;
  montoCentavos: number;
  motivo: string;
  estado: 'vigente' | 'anulado';
}

export type RecuperacionNueva = Omit<Recuperacion, 'estado'>;

export const claseDelCargo = (cargo: Pick<DocumentoPorCobrar, 'tipo'>): ClaseDelCargo =>
  esDeControl(cargo) ? 'control' : 'formal';

const sumaVigente = (recuperaciones: readonly Recuperacion[]): number =>
  recuperaciones.filter((r) => r.estado === 'vigente').reduce((suma, r) => suma + r.montoCentavos, 0);

export const recuperadoDe = sumaVigente;

/** Solo se castiga un cargo vigente. @throws CargoNoDisponible */
export function exigirCargoCastigable(documento: DocumentoPorCobrar): void {
  if (documento.clase !== 'cargo' || documento.estado !== 'vigente') {
    throw new CargoNoDisponible(etiquetaDe(documento), 0);
  }
}

/** El castigo es mayor que cero y cabe en lo que el cargo todavía debe. */
export function exigirMontoDeCastigo(
  documento: DocumentoPorCobrar,
  montoCentavos: number,
  saldoCentavos: number,
): void {
  if (montoCentavos <= 0) throw new MontoDeCastigoInvalido();
  if (montoCentavos > saldoCentavos) throw new CastigoExcedeElSaldo(etiquetaDe(documento), saldoCentavos);
}

/** Lo recuperado, sumado a lo ya recuperado, no pasa de lo castigado. */
export function exigirMontoDeRecuperacion(
  castigo: Castigo,
  montoCentavos: number,
  previas: readonly Recuperacion[],
): void {
  if (montoCentavos <= 0) throw new MontoDeCastigoInvalido();
  const disponible = castigo.montoCentavos - sumaVigente(previas);
  if (montoCentavos > disponible) throw new RecuperacionExcedeElCastigo(disponible);
}

/**
 * En ningún corte lo recuperado pasa de lo castigado, contando las recuperaciones anuladas hasta su día de anulación:
 * `desde` es el primer día en que el monto cabe. @throws FechaDeAplicacionInvalida
 */
export function exigirRecuperableA(fecha: string, desde: string | null): void {
  if (desde === null || fecha >= desde) return;
  const mensaje = `Ese monto ya estaba recuperado a esa fecha. Use el ${desde.split('-').reverse().join('/')} o una posterior.`;
  throw new FechaDeAplicacionInvalida(desde, null, mensaje);
}

/** Anular una recuperación quita saldo: no se puede si ese saldo ya se cobró o se perdonó. */
export function exigirRecuperacionSinCobrar(recuperacion: Recuperacion, saldoCentavos: number): void {
  if (recuperacion.montoCentavos > saldoCentavos) throw new RecuperacionYaCobrada(saldoCentavos);
}

/** La fecha no es futura ni anterior a los hechos de los que depende. @throws FechaDeAplicacionInvalida */
export function exigirFechaDeCastigo(fecha: string, hoy: string, hechos: readonly string[]): void {
  const minima = hechos.reduce((mayor, otra) => (otra > mayor ? otra : mayor), '0000-01-01');
  if (fecha > hoy || fecha < minima) throw new FechaDeAplicacionInvalida(minima);
}
