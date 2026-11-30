import { PeriodoNoEstaCerrado, PeriodoYaCerrado } from './cierre/errores-de-cierre.js';
import { PartidaInvalida, PeriodoContableCerrado, PeriodoDefinitivo } from './errores-de-partida.js';

export const ESTADOS_DE_PERIODO = ['abierto', 'cerrado', 'definitivo'] as const;
export type EstadoDePeriodo = (typeof ESTADOS_DE_PERIODO)[number];

export const MOTIVOS_DE_PERIODO_DEFINITIVO = ['impresion', 'cierre_de_ejercicio'] as const;
export type MotivoDePeriodoDefinitivo = (typeof MOTIVOS_DE_PERIODO_DEFINITIVO)[number];

/** El mes del período de cierre del ejercicio (período 13). */
export const MES_DE_CIERRE = 13;

/** Qué período es: el ejercicio (año) y el mes (1 a 12, o 13 para el cierre). */
export interface ClaveDePeriodo {
  ejercicio: number;
  mes: number;
}

export interface PropiedadesDePeriodo extends ClaveDePeriodo {
  /** `AAAA-MM-DD`. */
  desde: string;
  hasta: string;
  estado: EstadoDePeriodo;
  vecesReabierto: number;
  definitivoPor: MotivoDePeriodoDefinitivo | null;
}

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

const dosCifras = (numero: number) => String(numero).padStart(2, '0');

/** Último día del mes (`mes` de 1 a 12), con los años bisiestos. */
function ultimoDia(ejercicio: number, mes: number): number {
  return new Date(Date.UTC(ejercicio, mes, 0)).getUTCDate();
}

/** Las partes de una fecha `AAAA-MM-DD` que existe en el calendario. @throws PartidaInvalida si no es válida. */
function partesDeFecha(fecha: string): { ejercicio: number; mes: number; dia: number } {
  const partes = FECHA.exec(fecha);
  if (!partes) throw new PartidaInvalida('La fecha de la partida es inválida.');
  const [ejercicio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const existe = mes >= 1 && mes <= 12 && dia >= 1 && dia <= ultimoDia(ejercicio, mes);
  if (!existe) throw new PartidaInvalida('La fecha de la partida es inválida.');
  return { ejercicio, mes, dia };
}

/**
 * El período al que pertenece una fecha contable; con `periodo13` la fecha 31 de diciembre va al período de cierre.
 * @throws PartidaInvalida si la fecha no es válida o pide el período 13 con otra fecha.
 */
export function periodoDeFecha(fecha: string, periodo13: boolean): PropiedadesDePeriodo {
  const { ejercicio, mes, dia } = partesDeFecha(fecha);
  const base = { estado: 'abierto', vecesReabierto: 0, definitivoPor: null } as const;
  if (periodo13) {
    if (mes !== 12 || dia !== 31) throw new PartidaInvalida('El período 13 solo recibe partidas del 31 de diciembre.');
    return { ...base, ejercicio, mes: MES_DE_CIERRE, desde: fecha, hasta: fecha };
  }
  const inicioDelMes = `${fecha.slice(0, 7)}-01`;
  return {
    ...base,
    ejercicio,
    mes,
    desde: inicioDelMes,
    hasta: `${fecha.slice(0, 7)}-${dosCifras(ultimoDia(ejercicio, mes))}`,
  };
}

/** Mes de contabilidad con su estado; solo en un período abierto se escribe. */
export class Periodo {
  private constructor(private readonly propiedades: PropiedadesDePeriodo) {}

  static reconstruir(propiedades: PropiedadesDePeriodo): Periodo {
    return new Periodo(propiedades);
  }

  get clave(): ClaveDePeriodo {
    return { ejercicio: this.propiedades.ejercicio, mes: this.propiedades.mes };
  }

  get estaAbierto(): boolean {
    return this.propiedades.estado === 'abierto';
  }

  get etiqueta(): string {
    const { ejercicio, mes } = this.propiedades;
    return `${ejercicio}-${dosCifras(mes)}`;
  }

  /** @throws PeriodoContableCerrado o PeriodoDefinitivo si ya no admite partidas. */
  exigirAbierto(): void {
    if (this.propiedades.estado === 'cerrado') throw new PeriodoContableCerrado(this.etiqueta);
    if (this.propiedades.estado === 'definitivo') throw new PeriodoDefinitivo(this.etiqueta);
  }

  /** @throws PeriodoDefinitivo o PeriodoYaCerrado si el mes ya no está abierto: no hay nada que cerrar. */
  exigirCerrable(): void {
    if (this.propiedades.estado === 'definitivo') throw new PeriodoDefinitivo(this.etiqueta);
    if (this.propiedades.estado === 'cerrado') throw new PeriodoYaCerrado(this.etiqueta);
  }

  /** @throws PeriodoDefinitivo si ya se imprimió o se cerró el ejercicio; PeriodoNoEstaCerrado si está abierto. */
  exigirReabrible(): void {
    if (this.propiedades.estado === 'definitivo') throw new PeriodoDefinitivo(this.etiqueta);
    if (this.propiedades.estado === 'abierto') throw new PeriodoNoEstaCerrado(this.etiqueta);
  }

  instantanea(): Readonly<PropiedadesDePeriodo> {
    return { ...this.propiedades };
  }
}
