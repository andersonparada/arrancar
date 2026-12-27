import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { pendienteDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { netoDelFlete, propuestaDeRebajaDeFlete, type EntradaDelFlete } from '../../../dominio/rebaja-de-flete.js';
import type { FleteDeLaNotaDto } from '../../dto/notas.dto.js';

/** Lo que se puede rebajar de un flete y lo que se propone para la nota. */
export function fleteDeLaNota({
  linea,
  entradas,
  nota,
}: {
  linea: LineaDeCompra;
  entradas: readonly EntradaDelFlete[];
  nota: LineaDeCompra;
}): FleteDeLaNotaDto {
  const repartidoCentavos = entradas.reduce((suma, entrada) => suma + entrada.repartidoCentavos, 0n);
  const netoCentavos = netoDelFlete(entradas);
  const notaCentavos = pendienteDeLinea(nota);
  const totalCentavos = linea.costoCentavos;
  const propuesta = propuestaDeRebajaDeFlete({ notaCentavos, repartidoCentavos, totalCentavos, netoCentavos });
  return {
    lineaId: linea.lineaId,
    documento: linea.documento,
    numeroDeLinea: linea.numeroDeLinea,
    descripcion: linea.descripcion ?? null,
    repartido: deCentavosEnteros(repartidoCentavos),
    rebajado: deCentavosEnteros(repartidoCentavos - netoCentavos),
    neto: deCentavosEnteros(netoCentavos),
    propuesta: deCentavosEnteros(propuesta),
  };
}
