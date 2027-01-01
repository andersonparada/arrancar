import type { DatosDeConcepto, FormaDeCalculo } from './datos-de-concepto.js';
import { NATURALEZAS, type Naturaleza } from './naturalezas.js';

/** Un concepto que la ley obliga o supone: se siembra en cada empresa y no se elimina. */
export interface ConceptoDeLey {
  claveDeSistema: string;
  datos: DatosDeConcepto;
}

/** Código, nombre, naturaleza, forma de cálculo y, si difiere de lo habitual, lo demás. */
type Definicion = [string, string, Naturaleza, FormaDeCalculo, Partial<DatosDeConcepto>?];

const SIN_PRORRATEO = { proporcional: false };
// P-8: las dos de especie se siembran inactivas; cada empresa activa la que usa.
const INACTIVO = { activo: false };

/** Por clave de sistema, en el orden en que salen en el recibo. */
const DEFINICIONES: Record<string, Definicion> = {
  sueldo_ordinario: ['SUELDO', 'Sueldo ordinario', 'salario_ordinario', 'monto_fijo'],
  jornal: ['JORNAL', 'Jornal', 'salario_ordinario', 'por_dia'],
  destajo: ['DESTAJO', 'Destajo', 'salario_ordinario', 'por_unidad', { unidad: 'unidad' }],
  septimo_dia: ['SEPTIMO', 'Séptimo día', 'salario_ordinario', 'sistema'],
  asueto_pagado: ['ASUETO', 'Asueto pagado', 'salario_ordinario', 'sistema'],
  horas_extra: ['HORAS_EXTRA', 'Horas extra', 'salario_extraordinario', 'por_hora'],
  comision: ['COMISION', 'Comisión', 'comision', 'monto_fijo'],
  bonificacion_incentivo: ['BONIF_INCENTIVO', 'Bonificación incentivo', 'bonificacion_incentivo', 'sistema'],
  especie_alimentos_campo: ['ESPECIE_ALIM', 'Alimentos del campo', 'especie_alimentos_campo', 'monto_fijo', INACTIVO],
  ventaja_economica: ['VENTAJA_ECON', 'Ventaja económica', 'ventaja_economica', 'monto_fijo', INACTIVO],
  vacaciones_gozadas: ['VAC_GOZADAS', 'Vacaciones gozadas', 'vacaciones_gozadas', 'monto_fijo', SIN_PRORRATEO],
  vacaciones_compensadas: [
    'VAC_COMPENSADAS',
    'Vacaciones compensadas',
    'vacaciones_compensadas',
    'monto_fijo',
    SIN_PRORRATEO,
  ],
  aguinaldo: ['AGUINALDO', 'Aguinaldo', 'aguinaldo', 'monto_fijo', SIN_PRORRATEO],
  bono_14: ['BONO_14', 'Bono 14', 'bono_14', 'monto_fijo', SIN_PRORRATEO],
  indemnizacion: ['INDEMNIZACION', 'Indemnización', 'indemnizacion', 'monto_fijo', SIN_PRORRATEO],
  // C11: lo que paga el patrono por la suspensión de quien no está afiliado (CT art. 67); lo calcula el motor.
  pago_por_suspension_sin_igss: ['SUSP_SIN_IGSS', 'Pago por suspensión sin IGSS', 'complemento_de_subsidio', 'sistema'],
  // PL-8d: los pone el sistema al condonar una deuda (par) y al reintegrar lo descontado de más; no los crea la empresa.
  condonacion_de_deuda: ['CONDONACION', 'Condonación de deuda', 'condonacion_de_deuda', 'monto_fijo', SIN_PRORRATEO],
  condonacion_aplicada: [
    'CONDON_APLICADA',
    'Condonación aplicada',
    'condonacion_aplicada',
    'monto_fijo',
    SIN_PRORRATEO,
  ],
  reintegro_de_descuento: [
    'REINTEGRO',
    'Reintegro de descuento',
    'reintegro_de_descuento',
    'monto_fijo',
    SIN_PRORRATEO,
  ],
  igss_laboral: ['IGSS_LABORAL', 'Cuota laboral del IGSS', 'igss_laboral', 'sistema'],
  // Fase 1: el ISR se registra como un monto por mes calendario (C10); la proyección llega en la fase 2.
  isr: ['ISR', 'ISR retenido', 'isr', 'monto_mensual', SIN_PRORRATEO],
  embargo_alimentos: ['EMB_ALIMENTOS', 'Embargo por alimentos', 'embargo_alimentos', 'monto_fijo', SIN_PRORRATEO],
  embargo_judicial: ['EMB_JUDICIAL', 'Embargo judicial', 'embargo_judicial', 'monto_fijo', SIN_PRORRATEO],
  anticipo: ['ANTICIPO', 'Anticipo de salario', 'anticipo', 'monto_fijo', SIN_PRORRATEO],
  prestamo_de_tercero: ['PREST_TERCERO', 'Préstamo de tercero', 'prestamo_de_tercero', 'monto_fijo', SIN_PRORRATEO],
  cuota_sindical: ['CUOTA_SINDICAL', 'Cuota sindical', 'cuota_sindical', 'monto_fijo', SIN_PRORRATEO],
  igss_laboral_asumida: ['IGSS_LAB_ASUMIDA', 'Cuota laboral del IGSS asumida', 'igss_laboral_asumida', 'sistema'],
  igss_patronal: ['IGSS_PATRONAL', 'Cuota patronal del IGSS', 'igss_patronal', 'sistema'],
  irtra: ['IRTRA', 'Aporte al IRTRA', 'irtra', 'sistema'],
  intecap: ['INTECAP', 'Aporte al INTECAP', 'intecap', 'sistema'],
  provision_aguinaldo: ['PROV_AGUINALDO', 'Provisión de aguinaldo', 'provision_aguinaldo', 'sistema'],
  provision_bono_14: ['PROV_BONO_14', 'Provisión de bono 14', 'provision_bono_14', 'sistema'],
  provision_vacaciones: ['PROV_VACACIONES', 'Provisión de vacaciones', 'provision_vacaciones', 'sistema'],
  provision_indemnizacion: ['PROV_INDEMNIZ', 'Provisión de indemnización', 'provision_indemnizacion', 'sistema'],
  // C16: solo la calcula el motor si la empresa eligió provisionar las cuotas omitidas.
  provision_cuotas_omitidas: ['PROV_CUOTAS_OM', 'Provisión de cuotas omitidas', 'provision_cuotas_omitidas', 'sistema'],
  // PL-ASU: el recargo del art. 128; su clase de novedad es la única que lo usa.
  trabajo_en_descanso_o_asueto: [
    'TRAB_DESCANSO',
    'Trabajo en descanso o asueto',
    'salario_extraordinario',
    'sistema',
    { ordenEnRecibo: 55 },
  ],
  // PL-DIA: van al final, con su orden escrito, para no mover el de los demás (que sale de la posición).
  hora_ordinaria: ['HORA_ORD', 'Horas ordinarias', 'salario_ordinario', 'por_hora', { ordenEnRecibo: 25 }],
  // SUSP-1: el día en que empieza la incapacidad del IGSS, a cargo del patrono; a sueldo ya va en el sueldo.
  primer_dia_de_incapacidad: [
    'PRIMER_DIA_INCAP',
    'Primer día de incapacidad (a cargo del patrono)',
    'salario_ordinario',
    'sistema',
    { ordenEnRecibo: 52 },
  ],
  complemento_salario_minimo: [
    'COMPL_MINIMO',
    'Complemento al salario mínimo',
    'salario_ordinario',
    'sistema',
    { ordenEnRecibo: 35 },
  ],
  complemento_al_jornal: [
    'COMPL_JORNAL',
    'Complemento al jornal pactado',
    'salario_ordinario',
    'sistema',
    { ordenEnRecibo: 36 },
  ],
  // PL-COM: lo que acompaña a la comisión; lo calcula el motor, cada uno en su línea.
  asueto_de_comision: ['ASUETO_COMIS', 'Asueto de la comisión', 'comision', 'sistema', { ordenEnRecibo: 61 }],
  septimo_de_comision: ['SEPTIMO_COMIS', 'Séptimo día de la comisión', 'comision', 'sistema', { ordenEnRecibo: 62 }],
  complemento_de_comision: [
    'COMPL_COMISION',
    'Complemento al mínimo de la comisión',
    'salario_ordinario',
    'sistema',
    { ordenEnRecibo: 63 },
  ],
  // PL-COM-e: lo que falta a quien goza «con su sueldo»; lo calcula el sistema, sin días.
  complemento_de_vacaciones: [
    'COMPL_VACACIONES',
    'Complemento de vacaciones',
    'vacaciones_gozadas',
    'sistema',
    { ...SIN_PRORRATEO, ordenEnRecibo: 115 },
  ],
};

function datosDe([codigo, nombre, naturaleza, forma, extra]: Definicion, indice: number): DatosDeConcepto {
  return {
    nombreEnRecibo: null,
    referenciaDeProductividad: null,
    valor: null,
    proporcional: true,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    formulaTexto: null,
    imprimir: true,
    activo: true,
    codigo,
    nombre,
    tipo: NATURALEZAS[naturaleza].tipo,
    naturaleza,
    formaDeCalculo: forma,
    ordenEnRecibo: (indice + 1) * 10,
    ...extra,
  };
}

/**
 * Los conceptos de ley que se siembran en cada empresa: sueldo, jornal, destajo, séptimo, asueto y bonificación de
 * sistema [§22], prestaciones, descuentos, aportes y provisiones. No se eliminan ni cambian su naturaleza; sí su nombre.
 */
export const CONCEPTOS_DE_LEY: readonly ConceptoDeLey[] = Object.entries(DEFINICIONES).map(
  ([claveDeSistema, definicion], indice) => ({ claveDeSistema, datos: datosDe(definicion, indice) }),
);
