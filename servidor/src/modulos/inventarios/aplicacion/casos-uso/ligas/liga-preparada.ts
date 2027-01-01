import { deCentavosEnteros, deDiezmilesimas } from '../../../dominio/decimales.js';
import { DiferenciaPideMotivo } from '../../../dominio/errores-de-ligas.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { diferenciaPideMotivo, type TramoLigado } from '../../../dominio/liga-de-factura.js';
import type { LigaDto } from '../../dto/liga.dto.js';
import type { DocumentoPorLigar, LigaGuardada } from '../../puertos/ligas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import type { AjusteRegistrado } from './ajustar-la-liga.js';

/** Deshace la unidad de trabajo del ensayo y lleva fuera lo que habría quedado. */
export class FinDelEnsayo extends Error {
  constructor(readonly resultado: LigaDto) {
    super('ensayo');
  }
}

export interface LigaPreparada {
  factura: DocumentoPorLigar;
  lineas: Map<string, LineaDeCompra>;
  entradas: Map<string, DocumentoGuardado>;
  tramos: TramoLigado[];
}

export function exigirMotivo({ tramos, lineas }: LigaPreparada, motivo: string | null): void {
  if (motivo) return;
  for (const linea of lineas.values()) {
    const deLaLinea = tramos.filter((tramo) => tramo.lineaId === linea.lineaId);
    const recibido = deLaLinea.reduce((suma, tramo) => suma + tramo.costoRecibido, 0n);
    const facturado = deLaLinea.reduce((suma, tramo) => suma + tramo.costoFacturado, 0n);
    if (diferenciaPideMotivo(recibido, facturado))
      throw new DiferenciaPideMotivo({
        numeroDeLinea: linea.numeroDeLinea,
        recibido: deCentavosEnteros(recibido),
        facturado: deCentavosEnteros(facturado),
      });
  }
}

export const dtoDe = (liga: LigaGuardada, ajuste: Pick<AjusteRegistrado, 'enBodega' | 'yaSalido'>): LigaDto => ({
  ligaId: liga.id,
  documentoDeCompraId: liga.documentoDeCompraId,
  fecha: liga.fecha,
  renglones: liga.renglones.map((renglon) => ({
    ...{ entradaId: renglon.entradaId, movimientoId: renglon.movimientoId, lineaId: renglon.lineaId },
    cantidad: deDiezmilesimas(renglon.cantidad),
    costoRecibido: deCentavosEnteros(renglon.costoRecibido),
    costoFacturado: deCentavosEnteros(renglon.costoFacturado),
  })),
  ajuste: { enBodega: deCentavosEnteros(ajuste.enBodega), yaSalido: deCentavosEnteros(ajuste.yaSalido) },
  avisos: [],
});
