import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { unidadesAnimal } from '../../../dominio/carga-animal.js';
import type { AnimalesEnParcelaDto } from '../../dto/potrero.dto.js';
import type { DependenciasDePotreros } from './dependencias-de-potreros.js';

interface PreguntaDeAnimales {
  parcelaId: string;
  fecha: string;
}

/**
 * Responde la orden `ganaderia.animales_en_parcela`: cuántas cabezas y unidades animal pastoreaban en la parcela ese
 * día (para Cultivos y el panel). Corre en la transacción de quien pregunta.
 */
export class AnimalesEnParcela {
  constructor(private readonly dependencias: Pick<DependenciasDePotreros, 'consultas' | 'configuracion'>) {}

  async ejecutar(operador: Operador, { parcelaId, fecha }: PreguntaDeAnimales): Promise<AnimalesEnParcelaDto> {
    const { consultas, configuracion } = this.dependencias;
    const grupos = await consultas.gruposEnFecha(parcelaId, fecha);
    const kgPorUnidadAnimal = await configuracion.kgPorUnidadAnimal(operador);
    return unidadesAnimal({ grupos, kgPorUnidadAnimal });
  }
}
