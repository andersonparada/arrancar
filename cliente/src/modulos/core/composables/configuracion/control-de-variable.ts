import type {
  ControlDeVariable,
  NivelEditable,
  OpcionDeVariable,
  VariableConfiguracion,
} from '../../servicios/configuracion.api';
import { formatearFecha } from '../../utilidades/formato';

/** Las opciones por nombre (con los números en su orden natural: «30 días» antes que «100 días»). */
export const opcionesPorNombre = (opciones: readonly OpcionDeVariable[]) =>
  [...opciones].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es', { numeric: true }));

const sinValor = (valor: unknown) => valor === null || valor === undefined;

/** Lo que vale en ese nivel si no se guarda nada: empresa hereda de cuenta, servidor y predeterminado. */
export function heredadoDe(variable: VariableConfiguracion, nivel: NivelEditable): unknown {
  const { cuenta, instalacion } = variable.valores;
  const deArriba = nivel === 'empresa' ? [cuenta, instalacion] : [instalacion];
  return deArriba.find((valor) => valor !== undefined) ?? variable.predeterminado;
}

function etiquetaDe(opciones: readonly OpcionDeVariable[], valor: unknown): string {
  return opciones.find((opcion) => opcion.valor === valor)?.etiqueta ?? String(valor);
}

/** El valor según el control con que se edita la variable. */
function textoSegunControl(control: ControlDeVariable, valor: unknown): string {
  if (control.tipo === 'si_no') return valor ? 'Sí' : 'No';
  if (control.tipo === 'opcion') return etiquetaDe(control.opciones, valor);
  if (control.tipo === 'opciones' && Array.isArray(valor)) {
    return valor.map((uno) => etiquetaDe(control.opciones, uno)).join(', ') || 'Ninguna';
  }
  return control.tipo === 'fecha' ? formatearFecha(String(valor)) : textoSimple(valor);
}

const textoSimple = (valor: unknown) => (typeof valor === 'object' ? JSON.stringify(valor) : String(valor));

/** Un valor como lo lee el usuario; `formato` es el que aporta el módulo para objetos y listas. */
export function textoDelValor(
  { control }: VariableConfiguracion,
  valor: unknown,
  formato?: (valor: unknown) => string,
): string {
  if (sinValor(valor) || valor === '') return 'Sin definir';
  return formato ? formato(valor) : textoSegunControl(control, valor);
}

/** Sin nada escrito o elegido no se guarda: el nivel sigue heredando. Un número vacío no es un cero, ni hay fecha vacía. */
export const hayAlgoQueGuardar = ({ control }: VariableConfiguracion, borrador: unknown) =>
  !sinValor(borrador) && !(['numero', 'fecha'].includes(control.tipo) && borrador === '');

/** Marca o desmarca una opción; la lista queda en el orden en que la declara el servidor. */
export function alternarOpcion(
  opciones: readonly OpcionDeVariable[],
  marcadas: unknown,
  cambio: { valor: OpcionDeVariable['valor']; marcada: boolean },
): OpcionDeVariable['valor'][] {
  const actuales = new Set(Array.isArray(marcadas) ? (marcadas as OpcionDeVariable['valor'][]) : []);
  if (cambio.marcada) actuales.add(cambio.valor);
  else actuales.delete(cambio.valor);
  return opciones.map((opcion) => opcion.valor).filter((valor) => actuales.has(valor));
}
