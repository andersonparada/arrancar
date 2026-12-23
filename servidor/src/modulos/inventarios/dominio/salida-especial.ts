import { CAUSAS_DE_SALIDA_ESPECIAL, type CausaDeSalidaEspecial } from './documento.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import {
  exigirRenglones,
  textoObligatorio,
  textoOpcional,
  type EscritoComun,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

export interface SalidaEspecialEscrita extends EscritoComun {
  causa: CausaDeSalidaEspecial;
  /** «Acta de donación», «Retiro autorizado por el gerente»: obligatorio. */
  soporte: string;
  /** Quien recibe lo que sale (firma de la boleta). */
  entregadoA: string | null;
  /** Si el hecho exige factura según el régimen de IVA de la empresa (`reglaDeIva`). */
  requiereFactura: boolean;
}

/** La factura que la empresa emitió afuera por la salida (INV-P7 a). */
export interface FelDeSalidaEspecial {
  serieFel: string | null;
  numeroFel: string;
  autorizacionFel: string;
}

const FORMATO_DE_AUTORIZACION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Las salidas no llevan costo escrito: lo calcula el método de costeo. */
const sinCosto = (renglon: RenglonDePlan): RenglonDePlan => ({ ...renglon, costoTotal: 0n });

/**
 * Revisa una salida especial (§6.6): retiro del dueño, donación o muestra, con causa conocida y soporte escrito. El
 * costo lo pone el método; si requiere factura lo dice `requiereFactura` (el aviso con el costo se arma al guardar).
 * @throws DocumentoInvalido si algo no se cumple.
 */
export function planDeSalidaEspecial(datos: SalidaEspecialEscrita): PlanDeDocumento {
  if (!CAUSAS_DE_SALIDA_ESPECIAL.includes(datos.causa)) {
    throw new DocumentoInvalido('La causa de la salida no es válida.');
  }
  exigirRenglones(datos.renglones);
  return {
    clase: 'salida_especial',
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    causa: datos.causa,
    destino: null,
    conceptoDeGastoId: null,
    localidadId: null,
    departamentoId: null,
    activoFijoId: null,
    entregadoA: textoOpcional(datos.entregadoA, 'Entregado a', 150),
    soporte: textoObligatorio(datos.soporte, 'Soporte', 150),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    requiereFactura: datos.requiereFactura,
    renglones: datos.renglones.map(sinCosto),
    avisos: [],
  };
}

/** La FEL se anota completa (número y autorización) o no se anota: ambas son de la factura que la SAT autorizó. */
export function felValida(
  serie: string | null,
  numero: string | null,
  autorizacion: string | null,
): FelDeSalidaEspecial | null {
  const numeroLimpio = textoOpcional(numero, 'Número de la factura', 60);
  const autorizacionLimpia = autorizacion?.trim() ?? '';
  if (!numeroLimpio && !autorizacionLimpia) return null;
  if (!numeroLimpio || !FORMATO_DE_AUTORIZACION.test(autorizacionLimpia)) {
    throw new DocumentoInvalido('La factura se anota con su número y su número de autorización (formato UUID).');
  }
  return {
    serieFel: textoOpcional(serie, 'Serie de la factura', 60),
    numeroFel: numeroLimpio,
    autorizacionFel: autorizacionLimpia.toLowerCase(),
  };
}

const AVISO_DE_DONACION =
  'Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.';

const AVISO_DE_MUESTRA = 'La muestra se entrega gratis, pero se trata como una donación: también requiere factura.';

/**
 * Lo que la donación y la muestra advierten aparte del hecho generador; el retiro no tiene aviso propio. Es el mismo
 * texto en la pantalla de salidas especiales y al anular una venta, y no cita la ley (VCJ-4j).
 */
export function avisosPropiosDeLaCausa(causa: CausaDeSalidaEspecial): string[] {
  if (causa === 'muestra') return [AVISO_DE_MUESTRA];
  return causa === 'donacion' ? [AVISO_DE_DONACION] : [];
}

/**
 * Los avisos de una salida especial que requiere factura (§6.6, V-7): el IVA del retiro o la donación con el costo
 * mínimo de la base (sin el monto si quien mira no ve costos: `costoTotal` nulo), y el aviso propio de la donación o de
 * la muestra.
 */
export function avisosDeSalidaEspecial(datos: { causa: CausaDeSalidaEspecial; costoTotal: string | null }): string[] {
  const generador =
    'El retiro y la donación son hechos generadores del IVA (Ley del IVA art. 3 nums. 6 y 9): emita la factura ' +
    `con base no menor que el costo${datos.costoTotal === null ? '' : ` de Q ${datos.costoTotal}`} y anote su número aquí.`;
  const propios = avisosPropiosDeLaCausa(datos.causa);
  return datos.causa === 'muestra' ? [...propios, generador] : [generador, ...propios];
}
