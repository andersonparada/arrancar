/**
 * El impuesto de cada mes según el régimen (validado por el contador, 28-12-2026). Se calcula con la actividad del mes y
 * se paga el siguiente. Las tasas llegan como parámetros. El ISR sobre utilidades, el ISO y el IUSI no se calculan.
 */
import { desplazarMes } from '../meses.js';

export const CLASES_DE_IMPUESTO = ['iva', 'isr', 'ict'] as const;
export type ClaseDeImpuesto = (typeof CLASES_DE_IMPUESTO)[number];

export interface Regimen {
  iva: string;
  isr: string | null;
}

export interface Tasas {
  /** Porcentajes. */
  iva: number;
  pequeno: number;
  ict: number;
  ictExportacion: number;
  isrPrimerTramo: number;
  isrExcedente: number;
  isrLimiteCentavos: number;
}

/** Lo vendido y comprado en un mes, en centavos: lo que ya ocurrió más lo previsto que falta. */
export interface Actividad {
  ventasBase: number;
  ventasTotal: number;
  ivaDebito: number;
  ivaCredito: number;
  exportacion: number;
  retencionIva: number;
  retencionIsr: number;
}

export const actividadEnCero = (): Actividad => ({
  ventasBase: 0,
  ventasTotal: 0,
  ivaDebito: 0,
  ivaCredito: 0,
  exportacion: 0,
  retencionIva: 0,
  retencionIsr: 0,
});

export interface ImpuestoDeUnMes {
  /** El mes en que se paga. */
  mes: string;
  clase: ClaseDeImpuesto;
  centavos: number;
}

export type AvisoDeImpuestos = 'sin_regimen' | 'sin_regla' | 'isr_sobre_utilidades' | 'meses_sin_declarar';

export interface EntradaDeImpuestos {
  regimen: Regimen | null;
  tasas: Tasas;
  /** Los meses de actividad, en orden. */
  meses: ReadonlyArray<{ mes: string; actividad: Actividad }>;
  /** El crédito o las retenciones que sobraron antes del primer mes. */
  remanenteCentavos: number;
}

const porciento = (centavos: number, tasa: number) => Math.round((centavos * tasa) / 100);
const positivo = (centavos: number) => Math.max(0, centavos);

/** Lo que se debe de IVA (o del 5 %) antes de restar el remanente; puede salir negativo. */
type Regla = (actividad: Actividad, tasas: Tasas) => number;

const REGLAS_DE_IVA: Readonly<Record<string, Regla>> = {
  general: (a) => a.ivaDebito - a.ivaCredito - a.retencionIva,
  pequeno_contribuyente: (a, tasas) => porciento(a.ventasTotal, tasas.pequeno) - a.retencionIva,
};

/** El primario y pecuario paga sobre las ventas brutas; la exportación, a su tasa. */
const ict: Regla = (a, tasas) =>
  porciento(a.ventasTotal - a.exportacion, tasas.ict) + porciento(a.exportacion, tasas.ictExportacion);

/** Opcional simplificado: 5 % hasta el límite y 7 % del excedente, sin IVA y menos lo retenido. */
const isrOpcional: Regla = (a, tasas) => {
  const primero = Math.min(positivo(a.ventasBase), tasas.isrLimiteCentavos);
  const excedente = positivo(a.ventasBase - tasas.isrLimiteCentavos);
  return porciento(primero, tasas.isrPrimerTramo) + porciento(excedente, tasas.isrExcedente) - a.retencionIsr;
};

/** Lo que sobra de IVA pasa al mes siguiente; nunca entra como dinero. */
function iva(regla: Regla, { meses, tasas, remanenteCentavos }: EntradaDeImpuestos): ImpuestoDeUnMes[] {
  let remanente = remanenteCentavos;
  return meses.map(({ mes, actividad }) => {
    const saldo = regla(actividad, tasas) - remanente;
    remanente = positivo(-saldo);
    return { mes: desplazarMes(mes, 1), clase: 'iva', centavos: positivo(saldo) };
  });
}

const sinArrastre = (clase: ClaseDeImpuesto, regla: Regla, { meses, tasas }: EntradaDeImpuestos): ImpuestoDeUnMes[] =>
  meses.map(({ mes, actividad }) => ({
    mes: desplazarMes(mes, 1),
    clase,
    centavos: positivo(regla(actividad, tasas)),
  }));

export interface ResultadoDeImpuestos {
  impuestos: ImpuestoDeUnMes[];
  avisos: AvisoDeImpuestos[];
}

export function calcularImpuestos(entrada: EntradaDeImpuestos): ResultadoDeImpuestos {
  const { regimen } = entrada;
  if (!regimen) return { impuestos: [], avisos: ['sin_regimen'] };
  const reglaDeIva = REGLAS_DE_IVA[regimen.iva];
  const impuestos = reglaDeIva ? iva(reglaDeIva, entrada) : [];
  if (regimen.iva === 'primario_pecuario') impuestos.push(...sinArrastre('ict', ict, entrada));
  if (regimen.isr === 'opcional_simplificado') impuestos.push(...sinArrastre('isr', isrOpcional, entrada));
  const avisos: AvisoDeImpuestos[] = [];
  if (impuestos.length === 0) avisos.push('sin_regla');
  if (regimen.isr === 'utilidades') avisos.push('isr_sobre_utilidades');
  return { impuestos, avisos };
}
