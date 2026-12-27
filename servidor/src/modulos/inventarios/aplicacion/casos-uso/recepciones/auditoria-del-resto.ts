import { deCentavosEnteros } from '../../../dominio/decimales.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { Resto } from '../../puertos/repositorio-de-restos.js';
import { lineaParaAuditoria } from './descartar-linea.js';

/** El resto tal como queda en la auditoría: su línea, el monto, la causa y la nota que lo cubre. */
export function restoParaAuditoria(resto: Omit<Resto, 'vigente'>, [linea, nota]: readonly LineaDeCompra[]) {
  return {
    ...lineaParaAuditoria(linea!),
    restoId: resto.id,
    monto: deCentavosEnteros(resto.montoCentavos),
    causa: resto.causa,
    notaDeCredito: nota ? { documento: nota.documento, numeroDeLinea: nota.numeroDeLinea } : null,
  };
}
