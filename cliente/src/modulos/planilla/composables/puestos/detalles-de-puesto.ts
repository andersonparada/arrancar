import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidad,
  formatearCostoUnitario,
  formatearMonto,
  formatearOpcion,
  formatearTexto,
} from '@/modulos/core/utilidades/formato';
import type { OcupanteDelPuesto, Puesto } from '../../servicios/puestos.api';
import {
  NOMBRES_CORTOS_DE_TIPO_DE_PAGO,
  OPCIONES_DE_ACTIVIDAD,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_DESTINO,
  OPCIONES_DE_JORNADA,
  OPCIONES_DE_NATURALEZA,
  OPCIONES_DE_PERIODICIDAD,
  OPCIONES_DE_UNIDAD,
} from './opciones-de-puesto';

/** El salario con su unidad («Q4,000.00 por mes»); sin salario, una raya (destajo o puesto confidencial). */
export function textoDelSalario(
  puesto: Pick<Puesto, 'salarioBase' | 'unidadDelSalario'> | OcupanteDelPuesto['condicion'],
): string {
  if (puesto.salarioBase === null) return formatearTexto(null);
  const unidad = puesto.unidadDelSalario ? ` ${OPCIONES_DE_UNIDAD[puesto.unidadDelSalario]}` : '';
  return `${formatearMonto(puesto.salarioBase)}${unidad}`;
}

/** La jornada; la parcial dice sus horas por semana. */
export function textoDeLaJornada(puesto: Pick<Puesto, 'jornada' | 'horasSemanales'>): string {
  const nombre = formatearOpcion(OPCIONES_DE_JORNADA, puesto.jornada);
  return puesto.jornada === 'parcial' && puesto.horasSemanales ? `${nombre}: ${puesto.horasSemanales} h` : nombre;
}

/** Lo que muestra la tarjeta del puesto en la lista. El salario solo lo ve quien tiene `planilla.montos.ver`. */
export function detallesDeLaTarjeta(puesto: Puesto, verMontos: boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cada cuánto', valor: formatearOpcion(OPCIONES_DE_PERIODICIDAD, puesto.periodicidad) },
    { etiqueta: 'Departamento', valor: formatearTexto(puesto.departamentoNombre) },
  ];
  if (verMontos) detalles.unshift({ etiqueta: 'Salario', valor: textoDelSalario(puesto) });
  return detalles;
}

/** Todos los datos del puesto para su ficha, ya con formato. */
export function detallesDeLaFicha(puesto: Puesto, verMontos: boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cómo se paga', valor: NOMBRES_CORTOS_DE_TIPO_DE_PAGO[puesto.tipoDePago] },
    { etiqueta: 'Cada cuánto', valor: formatearOpcion(OPCIONES_DE_PERIODICIDAD, puesto.periodicidad) },
    { etiqueta: 'Jornada', valor: textoDeLaJornada(puesto) },
    { etiqueta: 'Actividad', valor: formatearOpcion(OPCIONES_DE_ACTIVIDAD, puesto.actividad) },
    { etiqueta: 'Clase de trabajo', valor: formatearOpcion(OPCIONES_DE_CLASE, puesto.claseDeTrabajo) },
    { etiqueta: 'Naturaleza de la labor', valor: formatearOpcion(OPCIONES_DE_NATURALEZA, puesto.naturalezaDeLaLabor) },
    { etiqueta: 'Departamento', valor: formatearTexto(puesto.departamentoNombre) },
    { etiqueta: 'Destino del costo', valor: formatearOpcion(OPCIONES_DE_DESTINO, puesto.destinoDelCosto) },
  ];
  if (verMontos) detalles.splice(2, 0, { etiqueta: 'Salario', valor: textoDelSalario(puesto) });
  if (puesto.descripcion) detalles.push({ etiqueta: 'Funciones', valor: puesto.descripcion, largo: true });
  return detalles;
}

const FORMAS_CON_DECIMALES = ['por_unidad', 'por_dia', 'por_hora'];

/** El valor según la forma de cálculo: porcentaje con «%» y los precios por unidad, día u hora con sus decimales. */
function textoDelValor(valor: string, formaDeCalculo: string): string {
  if (formaDeCalculo === 'porcentaje') {
    const numero = Number(valor);
    return `${formatearCantidad(numero, undefined, String(numero).split('.')[1]?.length ?? 0)} %`;
  }
  if (FORMAS_CON_DECIMALES.includes(formaDeCalculo)) return formatearCostoUnitario(valor);
  return formatearMonto(valor);
}

/** El valor y la cantidad de un concepto del puesto como texto; sin ellos, usa lo que trae el concepto. */
export function textoDelConcepto(
  concepto: Pick<Puesto['conceptos'][number], 'valor' | 'cantidad'> & { formaDeCalculo?: string },
): string {
  const partes = [
    concepto.valor === null ? null : `valor ${textoDelValor(concepto.valor, concepto.formaDeCalculo ?? '')}`,
    concepto.cantidad === null ? null : `cantidad ${concepto.cantidad}`,
  ].filter((parte) => parte !== null);
  return partes.length ? partes.join(' · ') : 'Con el valor del concepto';
}

/** Quienes ocupan el puesto, por nombre. */
export const ordenarOcupantes = (ocupantes: OcupanteDelPuesto[]): OcupanteDelPuesto[] =>
  [...ocupantes].sort((a, b) => a.trabajadorNombre.localeCompare(b.trabajadorNombre, 'es'));

/** «3 personas ocupan este puesto; 1 con condiciones ajustadas.» */
export function resumenDeOcupantes(ocupantes: OcupanteDelPuesto[]): string {
  if (!ocupantes.length) return 'Nadie ocupa este puesto todavía.';
  const ajustadas = ocupantes.filter((ocupante) => ocupante.condicion.ajustada).length;
  const personas = ocupantes.length === 1 ? '1 persona ocupa' : `${ocupantes.length} personas ocupan`;
  if (!ajustadas) return `${personas} este puesto.`;
  return `${personas} este puesto; ${ajustadas === 1 ? '1 con condiciones ajustadas' : `${ajustadas} con condiciones ajustadas`}.`;
}
