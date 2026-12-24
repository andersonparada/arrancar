import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { BaseDePorcentaje, Concepto, DatosDeConcepto, FormaDeCalculo } from '../../servicios/conceptos.api';
import { tipoDeNaturaleza } from './naturalezas';

export const OPCIONES_DE_FORMA: Record<FormaDeCalculo, string> = {
  monto_fijo: 'Monto fijo por período',
  monto_mensual: 'Monto por mes (se reparte entre las planillas del mes)',
  por_dia: 'Valor por día',
  por_hora: 'Valor por hora',
  por_unidad: 'Valor por unidad (destajo)',
  porcentaje: 'Porcentaje de una base',
  formula: 'Fórmula',
  sistema: 'Lo calcula el sistema con las cifras de la ley',
};

export const OPCIONES_DE_BASE: Record<BaseDePorcentaje, string> = {
  seguridad_social: 'Salario que cotiza al IGSS',
  isr: 'Base del ISR',
  ordinario: 'Salario ordinario',
  devengado: 'Total devengado',
  conceptos: 'Suma de los conceptos que elija',
};

/** Qué suma cada base, para las que conviene decirlo. */
export const AYUDAS_DE_BASE: Partial<Record<BaseDePorcentaje, string>> = {
  devengado: 'Lo devengado, sin reintegros de descuentos ni deudas condonadas.',
  seguridad_social: 'Sí incluye las deudas condonadas que cotizan al IGSS.',
  isr: 'Sí incluye las deudas condonadas que pagan ISR.',
};

/** El reintegro de un descuento no es salario: no entra en la base ni en la fórmula de otro concepto. */
export const conceptosQueCalculan = <T extends { naturaleza: string }>(conceptos: T[]): T[] =>
  conceptos.filter((concepto) => concepto.naturaleza !== 'reintegro_de_descuento');

/** Qué datos se piden según cómo se calcula el concepto y su naturaleza. */
export interface CamposQueAplican {
  valor: boolean;
  proporcional: boolean;
  base: boolean;
  conceptosBase: boolean;
  unidad: boolean;
  formula: boolean;
  referencia: boolean;
}

/** Lo que muestra cada campo del formulario mientras se edita un concepto. */
export interface EdicionDeConcepto {
  id: string | null;
  claveDeSistema: string | null;
  codigo: string;
  nombre: string;
  nombreEnRecibo: string;
  tipo: DatosDeConcepto['tipo'];
  naturaleza: string | null;
  formaDeCalculo: FormaDeCalculo;
  referenciaDeProductividad: string;
  valor: string;
  proporcional: boolean;
  baseDePorcentaje: BaseDePorcentaje | null;
  conceptosBaseIds: string[];
  unidad: string;
  formulaTexto: string;
  ordenEnRecibo: string;
  imprimir: boolean;
  activo: boolean;
}

/** Las formas de calcular que llevan un valor escrito (un monto o un porcentaje). */
export const FORMAS_CON_VALOR: FormaDeCalculo[] = [
  'monto_fijo',
  'monto_mensual',
  'por_dia',
  'por_hora',
  'por_unidad',
  'porcentaje',
];

/** Los datos que se piden: un concepto de sistema no pide nada (lo calcula el motor). */
export function camposQueAplican(forma: FormaDeCalculo, naturaleza: string | null, base: string | null) {
  return {
    valor: FORMAS_CON_VALOR.includes(forma),
    proporcional: forma === 'monto_fijo',
    base: forma === 'porcentaje',
    conceptosBase: forma === 'porcentaje' && base === 'conceptos',
    unidad: forma === 'por_unidad',
    formula: forma === 'formula',
    referencia: naturaleza === 'bonificacion_productividad_documentada',
  } satisfies CamposQueAplican;
}

/** El texto del campo del valor según la forma de calcular. */
export function etiquetaDelValor(forma: FormaDeCalculo): string {
  const etiquetas: Partial<Record<FormaDeCalculo, string>> = {
    monto_fijo: 'Monto por período (Q)',
    monto_mensual: 'Monto por mes (Q)',
    por_dia: 'Valor por día (Q)',
    por_hora: 'Valor por hora (Q)',
    por_unidad: 'Valor por unidad (Q)',
    porcentaje: 'Porcentaje (%)',
  };
  return etiquetas[forma] ?? 'Valor';
}

/** Un concepto nuevo: sin naturaleza todavía, con monto fijo y el orden que sigue al último del recibo. */
export function edicionNueva(ordenSugerido: number): EdicionDeConcepto {
  return {
    id: null,
    claveDeSistema: null,
    codigo: '',
    nombre: '',
    nombreEnRecibo: '',
    tipo: 'ingreso',
    naturaleza: null,
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: '',
    valor: '',
    proporcional: true,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: '',
    formulaTexto: '',
    ordenEnRecibo: String(ordenSugerido),
    imprimir: true,
    activo: true,
  };
}

/** El formulario con los datos de un concepto ya guardado. */
export function edicionDe(concepto: Concepto): EdicionDeConcepto {
  return {
    id: concepto.id,
    claveDeSistema: concepto.claveDeSistema,
    codigo: concepto.codigo,
    nombre: concepto.nombre,
    nombreEnRecibo: textoDeEdicion(concepto.nombreEnRecibo),
    tipo: concepto.tipo,
    naturaleza: concepto.naturaleza,
    formaDeCalculo: concepto.formaDeCalculo,
    referenciaDeProductividad: textoDeEdicion(concepto.referenciaDeProductividad),
    valor: textoDeEdicion(concepto.valor),
    proporcional: concepto.proporcional,
    baseDePorcentaje: concepto.baseDePorcentaje,
    conceptosBaseIds: [...concepto.conceptosBaseIds],
    unidad: textoDeEdicion(concepto.unidad),
    formulaTexto: textoDeEdicion(concepto.formulaTexto),
    ordenEnRecibo: String(concepto.ordenEnRecibo),
    imprimir: concepto.imprimir,
    activo: concepto.activo,
  };
}

const siAplica = <T>(aplica: boolean, valor: T, vacio: T): T => (aplica ? valor : vacio);

/** El valor escrito con punto decimal (el teclado del celular puede dar coma); vacío es `null`. */
const decimalONulo = (texto: string): string | null => textoONulo(sinMiles(texto));

/** Un concepto de ley (o que calcula el motor) no cambia sus datos protegidos desde esta pantalla. */
const esDeSistema = (edicion: EdicionDeConcepto): boolean =>
  edicion.claveDeSistema !== null || edicion.formaDeCalculo === 'sistema';

/**
 * Lo que de verdad se manda: los datos que no aplican a la forma de calcular elegida van vacíos. Un concepto de
 * sistema (de ley, sea cual sea su forma) conserva lo que tenía: lo calcula el motor y esta pantalla no lo toca.
 */
function datosSegunLaForma(edicion: EdicionDeConcepto) {
  const aplica = camposQueAplican(edicion.formaDeCalculo, edicion.naturaleza, edicion.baseDePorcentaje);
  const todo = esDeSistema(edicion);
  return {
    referenciaDeProductividad: siAplica(aplica.referencia || todo, textoONulo(edicion.referenciaDeProductividad), null),
    valor: siAplica(aplica.valor || todo, decimalONulo(edicion.valor), null),
    proporcional: siAplica(aplica.proporcional || todo, edicion.proporcional, true),
    baseDePorcentaje: siAplica(aplica.base || todo, edicion.baseDePorcentaje, null),
    conceptosBaseIds: siAplica(aplica.conceptosBase || todo, edicion.conceptosBaseIds, []),
    unidad: siAplica(aplica.unidad || todo, textoONulo(edicion.unidad), null),
    formulaTexto: siAplica(aplica.formula || todo, textoONulo(edicion.formulaTexto), null),
  };
}

/** Lo que se manda al servidor: lo vacío como `null`, el código en mayúsculas y el tipo el de la naturaleza elegida. */
export function datosDeConcepto(edicion: EdicionDeConcepto): DatosDeConcepto {
  const naturaleza = edicion.naturaleza ?? '';
  return {
    codigo: edicion.codigo.trim().toUpperCase(),
    nombre: edicion.nombre.trim(),
    nombreEnRecibo: textoONulo(edicion.nombreEnRecibo),
    tipo: tipoDeNaturaleza(naturaleza) ?? edicion.tipo,
    naturaleza,
    formaDeCalculo: edicion.formaDeCalculo,
    ...datosSegunLaForma(edicion),
    ordenEnRecibo: numeroONulo(edicion.ordenEnRecibo) ?? 0,
    imprimir: edicion.imprimir,
    activo: edicion.activo,
  };
}
