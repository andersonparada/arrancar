import type { ClaseDeDescuento } from '../../servicios/descuentos.tipos';

/** Qué campos lleva y exige cada clase de descuento. */
export interface CamposDeLaClase {
  esEmbargo: boolean;
  esAlimentos: boolean;
  /** Anticipos y deudas con el patrono siempre llevan monto total (para saber el saldo). */
  montoTotalObligatorio: boolean;
  /** Los voluntarios exigen la autorización escrita; el anticipo la usa solo para un plazo menor. */
  autorizacion: 'obligatoria' | 'opcional' | 'no';
  tieneBeneficiario: boolean;
  /** La deuda con el patrono pide de qué es y el documento que la respalda (CT arts. 61, 62 y 99). */
  conConstancia: boolean;
}

/** Las retenciones a favor de un tercero que llevan beneficiario: es un pasivo con un acreedor concreto (CT arts. 61, 96 y 97). */
const CON_BENEFICIARIO: ClaseDeDescuento[] = ['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario'];

/** Los voluntarios exigen la autorización escrita; la deuda con el patrono lleva en cambio su subtipo y su constancia. */
const VOLUNTARIOS: ClaseDeDescuento[] = ['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario'];

export function camposDeLaClase(clase: ClaseDeDescuento | null): CamposDeLaClase {
  const esAlimentos = clase === 'embargo_alimentos';
  const esEmbargo = esAlimentos || clase === 'embargo_comun';
  const voluntario = clase !== null && VOLUNTARIOS.includes(clase);
  const autorizacion = voluntario ? 'obligatoria' : clase === 'anticipo' ? 'opcional' : 'no';
  return {
    esEmbargo,
    esAlimentos,
    montoTotalObligatorio: clase === 'anticipo' || clase === 'deuda_con_el_patrono',
    autorizacion,
    conConstancia: clase === 'deuda_con_el_patrono',
    tieneBeneficiario: esEmbargo || (clase !== null && CON_BENEFICIARIO.includes(clase)),
  };
}
