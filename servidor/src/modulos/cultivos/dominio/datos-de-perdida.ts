import { esFechaValida } from './datos-de-ciclo.js';
import { FechaDePerdidaInvalida, PerdidaInvalida, SoporteOtraSinDetalle } from './errores-de-perdidas.js';

export const CAUSAS_DE_PERDIDA = [
  'sequia',
  'exceso_de_lluvia',
  'granizo',
  'helada',
  'plaga',
  'enfermedad',
  'incendio',
  'robo',
  'otra',
] as const;
export type CausaDePerdida = (typeof CAUSAS_DE_PERDIDA)[number];

export const SOPORTES_DE_PERDIDA = [
  'acta_notarial',
  'acta_de_la_sat',
  'denuncia',
  'informe_tecnico',
  'ninguno',
] as const;
export type SoporteDePerdida = (typeof SOPORTES_DE_PERDIDA)[number];

/** La superficie afectada de una parcela del ciclo, en centésimas de m². */
export interface ParcelaAfectada {
  parcelaId: string;
  superficieCentesimas: number;
}

/** Lo que se sabe de una pérdida al registrarla (`diseno-cultivos.md` §3.8 y §5.14). */
export interface DatosDePerdida {
  cicloId: string;
  localidadId: string;
  fecha: string;
  causa: CausaDePerdida;
  /** Obligatorio con la causa «otra». */
  detalle: string | null;
  parcelas: ParcelaAfectada[];
  /** El porcentaje del costo acumulado que se da de baja, en centésimas de por ciento; nulo si se escribió el monto. */
  porcentajeCentesimas: number | null;
  montoCentavos: number;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string | null;
}

/**
 * La fecha de la pérdida existe, no es futura y no es anterior a la fecha de inicio de la empresa.
 * @throws FechaDePerdidaInvalida si no cumple.
 */
export function exigirFechaDePerdida(fecha: string, limites: { hoy: string; inicio: string | null }): void {
  if (!esFechaValida(fecha)) throw new FechaDePerdidaInvalida('La fecha de la pérdida no es válida.');
  if (fecha > limites.hoy) throw new FechaDePerdidaInvalida('La pérdida no puede tener fecha futura.');
  if (limites.inicio !== null && fecha < limites.inicio)
    throw new FechaDePerdidaInvalida(
      `La pérdida no puede ser anterior a la fecha de inicio de la empresa (${limites.inicio}).`,
    );
}

/**
 * El monto que se da de baja: el porcentaje del saldo del ciclo, redondeado al centavo (mitad hacia arriba).
 * @throws PerdidaInvalida si el porcentaje no va entre 0.01 y 100.
 */
export function montoDePerdida(entrada: { porcentajeCentesimas: number; saldoCentavos: number }): number {
  const { porcentajeCentesimas, saldoCentavos } = entrada;
  if (!Number.isInteger(porcentajeCentesimas) || porcentajeCentesimas < 1 || porcentajeCentesimas > 10_000)
    throw new PerdidaInvalida('El porcentaje de la pérdida va entre 0.01 y 100.');
  return Math.floor((saldoCentavos * porcentajeCentesimas + 5_000) / 10_000);
}

/** Un informe técnico solo, o ningún soporte, no cumple la Ley del IVA art. 3 num. 7 (§3.8): se avisa, no se bloquea. */
export function perdidaSinActa(soporte: SoporteDePerdida): boolean {
  return soporte === 'ninguno' || soporte === 'informe_tecnico';
}

function exigirParcelas(parcelas: readonly ParcelaAfectada[]): void {
  if (parcelas.length === 0) throw new PerdidaInvalida('Elija al menos una parcela afectada.');
  const repetida = new Set(parcelas.map(({ parcelaId }) => parcelaId)).size !== parcelas.length;
  if (repetida) throw new PerdidaInvalida('Una parcela afectada no se repite.');
  if (parcelas.some(({ superficieCentesimas }) => !Number.isInteger(superficieCentesimas) || superficieCentesimas <= 0))
    throw new PerdidaInvalida('La superficie afectada de cada parcela debe ser mayor que cero.');
}

function exigirTexto(texto: string | null, campo: string, maximo: number): void {
  if (texto !== null && (texto.length < 1 || texto.length > maximo))
    throw new PerdidaInvalida(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
}

/** @throws PerdidaInvalida o SoporteOtraSinDetalle si los datos no cumplen las reglas de §5.14. */
export function exigirPerdidaValida(datos: DatosDePerdida): void {
  if (datos.causa === 'otra' && datos.detalle === null) throw new SoporteOtraSinDetalle();
  if (datos.montoCentavos <= 0) throw new PerdidaInvalida('El monto de la pérdida debe ser mayor que cero.');
  exigirParcelas(datos.parcelas);
  exigirTexto(datos.detalle, 'Detalle', 300);
  exigirTexto(datos.referenciaDelSoporte, 'Referencia del soporte', 120);
}
