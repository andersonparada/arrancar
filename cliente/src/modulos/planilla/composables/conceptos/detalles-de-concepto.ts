import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearMonto, formatearOpcion, formatearSiNo } from '@/modulos/core/utilidades/formato';
import type { Concepto } from '../../servicios/conceptos.api';
import { FORMAS_CON_VALOR, OPCIONES_DE_BASE, OPCIONES_DE_FORMA } from './edicion-de-concepto';
import { NOMBRES_DE_TIPO, nombreDeNaturaleza } from './naturalezas';

/** El valor del concepto con su unidad: un porcentaje o un monto; sin valor, una raya. */
export function textoDelValor(concepto: Pick<Concepto, 'valor' | 'formaDeCalculo'>): string {
  if (concepto.valor === null) return '—';
  return concepto.formaDeCalculo === 'porcentaje'
    ? formatearCantidad(concepto.valor, '%', 4)
    : formatearMonto(concepto.valor);
}

function detalleDeLaForma(concepto: Concepto): DetalleDeRegistro[] {
  if (concepto.formaDeCalculo === 'formula') {
    return [{ etiqueta: 'Fórmula', valor: concepto.formulaTexto ?? '—', largo: true }];
  }
  if (concepto.formaDeCalculo === 'porcentaje') {
    const base = formatearOpcion(OPCIONES_DE_BASE, concepto.baseDePorcentaje);
    return [{ etiqueta: 'Valor', valor: `${textoDelValor(concepto)} de ${base.toLowerCase()}` }];
  }
  if (!FORMAS_CON_VALOR.includes(concepto.formaDeCalculo)) return [];
  return [{ etiqueta: 'Valor', valor: textoDelValor(concepto) }];
}

/** Lo que muestra la tarjeta del concepto además de su nombre: de qué clase es y cómo se calcula. */
export function detallesDeConcepto(concepto: Concepto): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Tipo', valor: NOMBRES_DE_TIPO[concepto.tipo] },
    { etiqueta: 'Cómo se calcula', valor: formatearOpcion(OPCIONES_DE_FORMA, concepto.formaDeCalculo) },
    { etiqueta: 'Naturaleza', valor: nombreDeNaturaleza(concepto.naturaleza), largo: true },
    ...detalleDeLaForma(concepto),
    { etiqueta: 'Sale en el recibo', valor: formatearSiNo(concepto.imprimir) },
  ];
}

/** Las marcas que lleva el concepto junto a su nombre. */
export function marcasDeConcepto(concepto: Concepto): { texto: string; tono: 'campo' | 'trigo' | 'tierra' }[] {
  const marcas: { texto: string; tono: 'campo' | 'trigo' | 'tierra' }[] = [];
  if (concepto.claveDeSistema !== null) marcas.push({ texto: 'De ley', tono: 'campo' });
  if (concepto.afectacionesAjustadas) marcas.push({ texto: 'Afectaciones ajustadas', tono: 'trigo' });
  if (concepto.usaAfiliacion) marcas.push({ texto: 'Depende del IGSS', tono: 'tierra' });
  return marcas;
}
