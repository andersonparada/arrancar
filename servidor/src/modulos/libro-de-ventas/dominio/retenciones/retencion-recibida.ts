import {
  impuestoDeLaRegla,
  type ImpuestoRetenido,
  type OrigenDeRetencion,
  type ReglaDeRetencion,
} from './reglas-de-retencion.js';

/** Una retención que un cliente le practicó a la empresa (o que se espera que le practique). Todo el dinero, en centavos. */
export interface RetencionRecibida {
  id: string;
  empresaId: string;
  /** Nulo solo en las de saldo inicial y de liquidación de tarjeta. */
  documentoId: string | null;
  /** Quien retiene. */
  clienteId: string;
  regla: ReglaDeRetencion;
  impuesto: ImpuestoRetenido;
  origen: OrigenDeRetencion;
  referenciaDeSaldoInicial: string | null;
  /** La de la factura o la del documento de saldo inicial (`AAAA-MM-DD`); nula en la de liquidación de tarjeta. */
  fechaDelDocumento: string | null;
  base: number;
  /** En centésimas (15 % → 1500); nulo en el ISR por escalones o si el usuario no lo dijo. */
  porcentaje: number | null;
  montoPropuesto: number;
  monto: number;
  /** Lo que valía antes de que una nota de crédito la ajustara en proporción (igual a `monto` si no hay notas). */
  montoAntesDeNotas: number;
  motivoDelAjuste: string | null;
  esIndebida: boolean;
  constanciaId: string | null;
  /** Primer día del mes. */
  periodoDeAplicacion: string;
  descontadaEn: string | null;
  cobroId: string | null;
  estado: 'vigente' | 'anulada';
}

/** Lo que propone una estrategia para un documento: la retención sin identidad todavía. */
export interface RetencionEsperada {
  regla: ReglaDeRetencion;
  base: number;
  porcentaje: number | null;
  monto: number;
}

/** Lo que hace falta para crear una retención, además de lo que propone la regla. */
export interface DatosDeNuevaRetencion {
  empresaId: string;
  documentoId: string | null;
  clienteId: string;
  origen: OrigenDeRetencion;
  referenciaDeSaldoInicial?: string | null;
  fechaDelDocumento: string | null;
  periodoDeAplicacion: string;
  esIndebida?: boolean;
  motivo?: string | null;
}

/** La retención recién creada: vigente, sin constancia, sin descontar. */
export function nuevaRetencion(esperada: RetencionEsperada, datos: DatosDeNuevaRetencion): RetencionRecibida {
  return {
    id: crypto.randomUUID(),
    empresaId: datos.empresaId,
    documentoId: datos.documentoId,
    clienteId: datos.clienteId,
    regla: esperada.regla,
    impuesto: impuestoDeLaRegla(esperada.regla),
    origen: datos.origen,
    referenciaDeSaldoInicial: datos.referenciaDeSaldoInicial ?? null,
    fechaDelDocumento: datos.fechaDelDocumento,
    base: esperada.base,
    porcentaje: esperada.porcentaje,
    montoPropuesto: esperada.monto,
    monto: esperada.monto,
    montoAntesDeNotas: esperada.monto,
    motivoDelAjuste: datos.motivo ?? null,
    esIndebida: datos.esIndebida ?? false,
    constanciaId: null,
    periodoDeAplicacion: datos.periodoDeAplicacion,
    descontadaEn: null,
    cobroId: null,
    estado: 'vigente',
  };
}

/** Lo que el usuario ve de una retención: se deduce de sus columnas, no se guarda. */
export type EstadoVisibleDeRetencion = 'esperada' | 'informada' | 'con_constancia' | 'descontada' | 'anulada';

/** `descontada` gana sobre `con_constancia` si el cliente la descontó sin constancia; con constancia y descontada, la constancia manda. */
export function estadoVisibleDe(
  retencion: Pick<RetencionRecibida, 'estado' | 'constanciaId' | 'descontadaEn' | 'origen'>,
): EstadoVisibleDeRetencion {
  if (retencion.estado === 'anulada') return 'anulada';
  if (retencion.constanciaId) return 'con_constancia';
  if (retencion.descontadaEn) return 'descontada';
  return retencion.origen === 'calculada' ? 'esperada' : 'informada';
}
