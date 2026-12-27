import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { pendienteDeLinea } from '../../../dominio/linea-de-compra.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

/**
 * Rebajar el costo con mercadería todavía por recibir abarata lo que sí llegó: si la nota es de lo que nunca llegó, se
 * aplica con «Nunca llegó» (INV-5f). No bloquea: la nota puede ser de una rebaja de precio.
 */
export async function avisosDeFacturaPorRecibir(
  { lineas, recepciones }: Pick<DependenciasDeRecepciones, 'lineas' | 'recepciones'>,
  facturaId: string,
): Promise<string[]> {
  const deLaFactura = await lineas.buscar(await recepciones.lineasMarcadas(facturaId));
  const falta = deLaFactura
    .filter((linea) => !linea.descartada)
    .reduce((suma, linea) => suma + pendienteDeLinea(linea), 0n);
  if (falta <= 0n) return [];
  return [
    `A esta factura todavía le falta por recibir Q${deCentavosEnteros(falta)}. La rebaja se repartió solo entre lo que sí llegó: si la nota es de lo que nunca llegó, anule esta rebaja y use «Aplicar la nota», «Nunca llegó».`,
  ];
}
