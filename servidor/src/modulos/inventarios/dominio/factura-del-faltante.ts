import { CAUSAS_EXCEPTUADAS, type EstadoDeAjuste } from './ajuste.js';
import { REGIMENES_DE_IVA_CON_DEBITO } from './regla-de-iva.js';

/** La respuesta de una persona a «Requiere factura»; nula mientras nadie responde. */
export const RESOLUCIONES_DE_FACTURA = ['facturado', 'no_se_factura'] as const;

export type ResolucionDeFactura = (typeof RESOLUCIONES_DE_FACTURA)[number];

/** En qué se apoya «No se factura». La decide el servidor, en este orden. */
export const RAZONES_SIN_FACTURA = ['sin_debito_fiscal', 'causa_exceptuada', 'sin_costo'] as const;

export type RazonSinFactura = (typeof RAZONES_SIN_FACTURA)[number];

export const ESTADOS_DE_FACTURA = ['anotada', 'pendiente', 'no_se_factura', 'no_aplica'] as const;

export type EstadoDeFactura = (typeof ESTADOS_DE_FACTURA)[number];

export interface SituacionDeFactura {
  estadoDelAjuste: EstadoDeAjuste;
  requiereFactura: boolean;
  resolucion: ResolucionDeFactura | null;
  sinFacturaPor: RazonSinFactura | null;
  /** Los errores de registro vigentes devolvieron toda la cantidad: la pérdida no existió. */
  corregidoPorCompleto: boolean;
  /** Lo que sigue faltando, con sus repartos, cuesta Q0.00. */
  sinCostoPorFacturar: boolean;
}

/** Lo que dice cada línea sobre su factura. «Pendiente» no se guarda: se deduce. */
export function estadoDeLaFactura(situacion: SituacionDeFactura): EstadoDeFactura {
  const { resolucion, sinFacturaPor } = situacion;
  if (resolucion === 'facturado') return 'anotada';
  if (!situacion.requiereFactura || situacion.estadoDelAjuste !== 'aprobado') return 'no_aplica';
  if (situacion.corregidoPorCompleto) return 'no_aplica';
  const volvioACostar = sinFacturaPor === 'sin_costo' && !situacion.sinCostoPorFacturar;
  return resolucion === 'no_se_factura' && !volvioACostar ? 'no_se_factura' : 'pendiente';
}

export interface CostoDeLoQueFalta {
  /** El costo del movimiento menos los errores de registro vigentes, sin los repartos (centavos). */
  costoQueFalta: bigint;
  /** Fletes y rebajas vigentes repartidos a la salida, con su signo (centavos). */
  repartosVigentes: bigint;
  /** Diezmilésimas, en positivo. */
  cantidadDelFaltante: bigint;
  cantidadQueFalta: bigint;
}

/**
 * El costo por facturar. El reparto de una salida no baja cuando se corrige parte del faltante, así que se toma en la
 * proporción de lo que sigue faltando, redondeado a centavos (la mitad se aleja del cero, como en la base).
 */
export function costoPorFacturarDe(costo: CostoDeLoQueFalta): bigint {
  const { costoQueFalta, repartosVigentes, cantidadDelFaltante: total, cantidadQueFalta: falta } = costo;
  const signo = repartosVigentes < 0n ? -1n : 1n;
  const repartos = (2n * signo * repartosVigentes * falta + total) / (2n * total);
  return costoQueFalta + signo * repartos;
}

export interface DatosParaNoFacturar {
  /** El régimen de IVA a la fecha del ajuste; nulo si la empresa no tiene datos fiscales. */
  regimenDeIva: string | null;
  causa: string;
  conSoporte: boolean;
  /** Solo es cierto si el costo se pudo comprobar **y** quien responde puede verlo. */
  sinCostoComprobado: boolean;
}

/** Si la empresa, según sus datos fiscales, seguro no genera débito fiscal: sin datos se asume que sí. */
export const sinDebitoFiscal = (regimenDeIva: string | null): boolean =>
  regimenDeIva !== null && !REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva);

export const causaExceptuadaConSoporte = (causa: string, conSoporte: boolean): boolean =>
  conSoporte && (CAUSAS_EXCEPTUADAS as readonly string[]).includes(causa);

/** La primera razón que permite indicar que un faltante no se factura; nula si ninguna. */
export function razonParaNoFacturar(datos: DatosParaNoFacturar): RazonSinFactura | null {
  if (sinDebitoFiscal(datos.regimenDeIva)) return 'sin_debito_fiscal';
  if (causaExceptuadaConSoporte(datos.causa, datos.conSoporte)) return 'causa_exceptuada';
  return datos.sinCostoComprobado ? 'sin_costo' : null;
}
