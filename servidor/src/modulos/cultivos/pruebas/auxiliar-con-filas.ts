import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { CostosDelAuxiliarDto } from '../aplicacion/dto/labor.dto.js';
import { AuxiliarEnMemoria } from './dobles-de-labores.js';

/** El auxiliar en memoria que además devuelve las filas del ciclo, como el real, para que los casos de uso las vean. */
export class AuxiliarConFilas extends AuxiliarEnMemoria {
  override async deCiclo(cicloId: string): Promise<CostosDelAuxiliarDto> {
    const propias = this.filas.filter((fila) => fila.cicloId === cicloId);
    const filas = propias.map((fila, indice) => ({
      ...{ id: `fila-${indice}`, fecha: fila.fecha, fechaDelHecho: fila.fechaDelHecho ?? fila.fecha },
      ...{ origen: fila.origen, origenId: fila.origenId, rubroId: fila.rubroId, rubroNombre: null },
      ...{
        parcelaId: fila.parcelaId,
        monto: deCentavos(fila.montoCentavos),
        esReversa: fila.esReversa,
        traslado: null,
      },
    }));
    const total = propias.reduce((suma, fila) => suma + fila.montoCentavos, 0);
    const cifras = { costoReal: deCentavos(total), pasoABodega: '0.00', quedaEnElCiclo: deCentavos(total) };
    return { cicloId, ...cifras, filas };
  }
}
