import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AVISO_DE_NOTA_SIN_MARCA,
  notaSinMarcaDescuadra,
  type LineaDeCompra,
} from '../../../dominio/linea-de-compra.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

/**
 * El aviso de la nota sin la marca de inventario (no bloquea): abonó el gasto y la factura que corrige fue al puente.
 * `lineaIds` son las líneas de la factura de las entradas que la nota toca.
 */
export async function avisosDeNotaSinMarca(
  dependencias: DependenciasDeRecepciones,
  operador: Operador,
  { nota, lineaIds }: { nota: LineaDeCompra; lineaIds: readonly (string | null | undefined)[] },
): Promise<string[]> {
  if (nota.enPuente || !(await dependencias.avisoDeNota.avisa(operador))) return [];
  const ids = lineaIds.map((id) => id ?? '');
  const deLaFactura = await dependencias.lineas.buscar([...new Set(ids.filter(Boolean))]);
  const porId = new Map(deLaFactura.map((linea) => [linea.lineaId, linea]));
  const descuadra = notaSinMarcaDescuadra(
    nota,
    ids.map((id) => porId.get(id)),
  );
  return descuadra ? [AVISO_DE_NOTA_SIN_MARCA] : [];
}
