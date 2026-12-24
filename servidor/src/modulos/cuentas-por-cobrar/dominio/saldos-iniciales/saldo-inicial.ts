import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosDeAnticipo } from '../cobros/anticipos.js';
import type { ClaseDeRecibo } from '../cobros/clases-de-recibo.js';
import { ClaseDelSaldoObligatoria } from '../cobros/errores-de-pagos-en-caja.js';
import type { ContrasenaDelCliente } from '../contrasena-del-cliente.js';
import { validarContrasena } from '../contrasena-del-cliente.js';
import type { ClaseDeDocumento } from '../documento-por-cobrar.js';
import { exigirVencimientoValido } from '../vencimiento.js';
import {
  anticipoDelSaldo,
  exigirSinDatosDeAnticipo,
  type AnticipoDelSaldoPedido,
} from './anticipo-del-saldo-inicial.js';
import { DatoDeSaldoInicialInvalido, EmisionNoAnteriorAlInicio } from './errores.js';

/** Los documentos que se pueden traer del sistema anterior y lo que cada uno es en la cartera. */
export const CLASE_DE_CADA_TIPO = {
  factura: 'cargo',
  factura_cambiaria: 'cargo',
  nota_de_debito: 'cargo',
  otro_cargo: 'cargo',
  nota_de_credito: 'abono',
  nota_de_abono: 'abono',
} as const satisfies Record<string, ClaseDeDocumento>;
export type TipoDeDocumentoInicial = keyof typeof CLASE_DE_CADA_TIPO;

/** El anticipo o pago de más que el cliente dejó antes del corte: no es un documento, es un cobro sin dinero nuevo. */
export const SALDO_A_FAVOR = 'saldo_a_favor';
export type TipoDeSaldoInicial = TipoDeDocumentoInicial | typeof SALDO_A_FAVOR;
export const TIPOS_DE_SALDO: readonly TipoDeSaldoInicial[] = [
  ...(Object.keys(CLASE_DE_CADA_TIPO) as TipoDeDocumentoInicial[]),
  SALDO_A_FAVOR,
];

/** Lo que se escribe para cargar un saldo inicial (formulario y Excel). Dinero como texto. */
export interface SolicitudDeSaldoInicial extends AnticipoDelSaldoPedido {
  clienteId: string;
  tipo: TipoDeSaldoInicial;
  serie?: string | null | undefined;
  numero?: string | null | undefined;
  referencia?: string | null | undefined;
  fechaEmision: string;
  vencimiento?: string | null | undefined;
  /** El total del documento; en un saldo a favor, si se escribe, es el mismo saldo. */
  total?: string | null | undefined;
  saldoPendiente: string;
  contrasenaDelCliente?: string | null | undefined;
  fechaDeContrasena?: string | null | undefined;
  fechaProbableDePago?: string | null | undefined;
  /** Solo el saldo a favor, y obligatoria: a qué ventas se podrá aplicar (factura o comprobante de control). */
  claseDelSaldoAFavor?: ClaseDeRecibo | null | undefined;
}

export interface DocumentoInicial {
  clienteId: string;
  tipo: TipoDeDocumentoInicial;
  clase: ClaseDeDocumento;
  serie: string | null;
  numero: string;
  referencia: string | null;
  fechaEmision: string;
  /** `null` en un cargo sin vencimiento escrito: quien lo guarda propone el del cliente. */
  vencimiento: string | null;
  totalCentavos: number;
  saldoAlInicioCentavos: number;
  contrasena: ContrasenaDelCliente | null;
}

export interface SaldoAFavorInicial {
  clienteId: string;
  tipo: typeof SALDO_A_FAVOR;
  fechaEmision: string;
  montoCentavos: number;
  referencia: string | null;
  claseDeRecibo: ClaseDeRecibo;
  /** `null`: pago de más, sin control de prestación. */
  anticipo: DatosDeAnticipo | null;
}

export type SaldoInicialPreparado = DocumentoInicial | SaldoAFavorInicial;

export const esSaldoAFavor = (saldo: SaldoInicialPreparado): saldo is SaldoAFavorInicial =>
  saldo.tipo === SALDO_A_FAVOR;

const texto = (valor: string | null | undefined): string | null => valor?.trim() || null;

function exigirCorto(campo: string, valor: string | null, maximo: number): void {
  if (valor !== null && valor.length > maximo) {
    throw new DatoDeSaldoInicialInvalido(campo, `Use como máximo ${maximo} caracteres.`);
  }
}

function positivo(campo: string, valor: string): number {
  const centavos = aCentavos(valor);
  if (centavos <= 0) throw new DatoDeSaldoInicialInvalido(campo, 'El monto debe ser mayor que cero.');
  return centavos;
}

/** El total del documento y lo que faltaba cobrar de él. */
function importes({ total, saldoPendiente }: SolicitudDeSaldoInicial) {
  if (!total) throw new DatoDeSaldoInicialInvalido('total', 'Escriba el total del documento.');
  const totalCentavos = positivo('total', total);
  const saldoAlInicioCentavos = positivo('saldoPendiente', saldoPendiente);
  if (saldoAlInicioCentavos > totalCentavos) {
    throw new DatoDeSaldoInicialInvalido('saldoPendiente', 'El saldo pendiente no puede pasar del total.');
  }
  return { totalCentavos, saldoAlInicioCentavos };
}

function contrasenaDe(solicitud: SolicitudDeSaldoInicial, clase: ClaseDeDocumento): ContrasenaDelCliente | null {
  const numero = texto(solicitud.contrasenaDelCliente);
  const { fechaDeContrasena: fecha = null, fechaProbableDePago = null } = solicitud;
  if ([numero, fecha, fechaProbableDePago].every((dato) => dato === null)) return null;
  if (clase === 'abono') {
    throw new DatoDeSaldoInicialInvalido('contrasenaDelCliente', 'Las notas a favor del cliente no llevan contraseña.');
  }
  if (numero === null || fecha === null) {
    throw new DatoDeSaldoInicialInvalido('contrasenaDelCliente', 'La contraseña lleva su número y su fecha.');
  }
  return validarContrasena({ numero, fecha, fechaProbableDePago }, [solicitud]);
}

function vencimientoDe(solicitud: SolicitudDeSaldoInicial, clase: ClaseDeDocumento): string | null {
  const vencimiento = solicitud.vencimiento ?? null;
  if (vencimiento === null) return null;
  if (clase === 'abono') throw new DatoDeSaldoInicialInvalido('vencimiento', 'Las notas a favor no vencen.');
  exigirVencimientoValido(solicitud.fechaEmision, vencimiento);
  return vencimiento;
}

function documento(solicitud: SolicitudDeSaldoInicial, tipo: TipoDeDocumentoInicial): DocumentoInicial {
  if ((solicitud.claseDelSaldoAFavor ?? null) !== null) {
    throw new DatoDeSaldoInicialInvalido('claseDelSaldoAFavor', 'Solo un saldo a favor lleva esa elección.');
  }
  exigirSinDatosDeAnticipo(solicitud);
  const numero = texto(solicitud.numero);
  const serie = texto(solicitud.serie);
  if (numero === null) throw new DatoDeSaldoInicialInvalido('numero', 'Escriba el número del documento.');
  exigirCorto('numero', numero, 30);
  exigirCorto('serie', serie, 30);
  const clase = CLASE_DE_CADA_TIPO[tipo];
  return {
    clienteId: solicitud.clienteId,
    tipo,
    clase,
    serie,
    numero,
    referencia: texto(solicitud.referencia),
    fechaEmision: solicitud.fechaEmision,
    vencimiento: vencimientoDe(solicitud, clase),
    ...importes(solicitud),
    contrasena: contrasenaDe(solicitud, clase),
  };
}

const AJENOS_AL_SALDO_A_FAVOR = [
  'serie',
  'numero',
  'vencimiento',
  'contrasenaDelCliente',
  'fechaDeContrasena',
  'fechaProbableDePago',
] as const;

function saldoAFavor(solicitud: SolicitudDeSaldoInicial): SaldoAFavorInicial {
  const sobra = AJENOS_AL_SALDO_A_FAVOR.find((campo) => texto(solicitud[campo]) !== null);
  if (sobra) throw new DatoDeSaldoInicialInvalido(sobra, 'Un saldo a favor no lleva ese dato.');
  const montoCentavos = positivo('saldoPendiente', solicitud.saldoPendiente);
  if (solicitud.total && aCentavos(solicitud.total) !== montoCentavos) {
    throw new DatoDeSaldoInicialInvalido('total', 'En un saldo a favor, el total es el mismo saldo (o déjelo vacío).');
  }
  const claseDeRecibo = solicitud.claseDelSaldoAFavor;
  if (!claseDeRecibo) throw new ClaseDelSaldoObligatoria();
  return {
    clienteId: solicitud.clienteId,
    tipo: SALDO_A_FAVOR,
    fechaEmision: solicitud.fechaEmision,
    montoCentavos,
    referencia: texto(solicitud.referencia),
    claseDeRecibo,
    anticipo: anticipoDelSaldo(solicitud, claseDeRecibo),
  };
}

/**
 * Valida un saldo inicial (§6.2 y §8.9 de cartera): anterior a la fecha de inicio, con lo que faltaba cobrar y sin pasar
 * del total; un saldo a favor es solo el dinero que el cliente dejó.
 * @throws EmisionNoAnteriorAlInicio, DatoDeSaldoInicialInvalido, ClaseDelSaldoObligatoria, VencimientoInvalido, ContrasenaInvalida
 */
export function prepararSaldoInicial(solicitud: SolicitudDeSaldoInicial, fechaDeInicio: string): SaldoInicialPreparado {
  if (solicitud.fechaEmision >= fechaDeInicio) throw new EmisionNoAnteriorAlInicio(fechaDeInicio);
  exigirCorto('referencia', texto(solicitud.referencia), 100);
  return solicitud.tipo === SALDO_A_FAVOR ? saldoAFavor(solicitud) : documento(solicitud, solicitud.tipo);
}
