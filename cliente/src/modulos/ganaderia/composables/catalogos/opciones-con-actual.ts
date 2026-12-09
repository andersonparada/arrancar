import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/**
 * Las opciones de un selector con la que el registro ya tiene: si ese registro quedó fuera de la lista (una finca o un
 * tercero inactivo), se agrega con su nombre guardado para que el selector no lo muestre vacío ni lo pierda al guardar.
 * Todo queda ordenado por nombre, con «Sin elegir» o «Elija una opción» primero.
 */
export function conOpcionActual(opciones: OpcionDeRegistro[], valor: string | null, texto: string): OpcionDeRegistro[] {
  if (!valor || !texto || opciones.some((opcion) => opcion.valor === valor)) return opciones;
  const [vacia, ...resto] = opciones;
  const conActual = [...resto, { valor, texto }].sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return vacia ? [vacia, ...conActual] : conActual;
}
