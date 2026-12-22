import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DatosDeProduccionEsperada } from '../../../dominio/produccion-esperada.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';

export const AVISO_DE_PRODUCCION_CAMBIADA = {
  codigo: 'produccion_esperada_cambio_despues_de_dividir',
  mensaje: 'La producción esperada del ciclo cambió después de la división; revísela.',
} as const;

const mismaCantidad = (a: string | null, b: string | null): boolean =>
  a === b || (a !== null && b !== null && Number(a) === Number(b));

function mismasProducciones(a: readonly DatosDeProduccionEsperada[], b: readonly DatosDeProduccionEsperada[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((produccion) =>
    b.some((otra) => otra.articuloId === produccion.articuloId && mismaCantidad(otra.cantidad, produccion.cantidad)),
  );
}

/**
 * Al anular una división el origen recupera la producción esperada del principal y de los coproductos que tenía antes
 * de dividir (la foto de la auditoría). Si cambió después de dividir, se conserva la actual y se avisa.
 * @returns el principal que debe quedar en el origen (nulo conserva el actual) y si hay que avisar del cambio.
 */
export async function restaurarProduccionesEsperadas(
  dependencias: Pick<DependenciasDeDivisiones, 'fotos' | 'produccionesEsperadas'>,
  operador: Operador,
  entrada: { divisionId: string; origen: Ciclo },
): Promise<{ produccionEsperada: string | null; avisar: boolean }> {
  const { fotos, produccionesEsperadas } = dependencias;
  const { divisionId, origen } = entrada;
  const foto = await fotos.delOrigen(divisionId);
  if (!foto?.despues) return { produccionEsperada: null, avisar: false };
  const actuales = await produccionesEsperadas.consultas.listar(origen.id.valor);
  const principal = origen.instantanea().produccionEsperada;
  const igual =
    mismaCantidad(principal, foto.despues.produccionEsperada) &&
    mismasProducciones(actuales, foto.despues.produccionesEsperadas);
  if (!igual) return { produccionEsperada: null, avisar: true };
  const { localidadId } = origen.instantanea();
  const ciclo = { id: origen.id.valor, empresaId: operador.empresaId, localidadId };
  await produccionesEsperadas.repositorio.reemplazar(ciclo, foto.antes.produccionesEsperadas);
  return { produccionEsperada: foto.antes.produccionEsperada, avisar: false };
}
