import type { DatosDeRestoDeCompra, LineaDeResto } from '../../../../core/contratos/inventarios-restos.contratos.js';
import { esNotaDeCredito, ivaNoAcreditableDelTramo, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { Resto } from '../../puertos/repositorio-de-restos.js';

/** La línea como la necesita Contabilidad; `desde` es donde empieza el tramo del resto dentro de su costo. */
function lineaDeResto(linea: LineaDeCompra, tramo: { desde: bigint; monto: bigint }): LineaDeResto {
  return {
    documentoId: linea.documentoId,
    lineaId: linea.lineaId,
    conceptoId: linea.conceptoId!,
    esNotaDeCredito: esNotaDeCredito(linea),
    enPuente: linea.enPuente ?? false,
    ivaNoAcreditableCentavos: Number(ivaNoAcreditableDelTramo(linea, tramo)),
    documentoAfectadoId: linea.documentoAfectadoId,
    emisionDeLaFacturaAfectada: linea.emisionDeLaFacturaAfectada ?? null,
  };
}

export interface RestoConLineas {
  resto: Omit<Resto, 'vigente'>;
  /** La de la factura y, en la compensación, la de la nota. */
  lineas: readonly LineaDeCompra[];
  /** Lo consumido de cada línea antes de este resto. */
  desde: readonly bigint[];
  fecha: string;
}

export function datosDelResto({ resto, lineas, desde, fecha }: RestoConLineas): DatosDeRestoDeCompra {
  const monto = resto.montoCentavos;
  const deResto = lineas.map((linea, indice) => lineaDeResto(linea, { desde: desde[indice]!, monto }));
  return {
    empresaId: resto.empresaId,
    descarteId: resto.id,
    causa: resto.causa,
    montoCentavos: Number(monto),
    fecha,
    documentoId: deResto[0]!.documentoId,
    enPuente: deResto[0]!.enPuente,
    lineas: deResto,
  };
}
