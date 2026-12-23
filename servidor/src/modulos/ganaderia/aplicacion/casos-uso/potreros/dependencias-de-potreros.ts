import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { cargaPorHectarea, unidadesAnimal, type GrupoDeAnimales } from '../../../dominio/carga-animal.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasPotreros } from '../../puertos/consultas-potreros.js';
import type { ParcelasDeGanaderia } from '../../puertos/parcelas-de-ganaderia.js';
import type { RepositorioPotreros } from '../../puertos/repositorio-potreros.js';
import type { FilaDePotrero, PotreroDto } from '../../dto/potrero.dto.js';

/** Lo que usan los casos de uso de los potreros. */
export interface DependenciasDePotreros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPotreros;
  consultas: ConsultasPotreros;
  configuracion: ConfiguracionDeGanaderia;
  parcelas: ParcelasDeGanaderia;
  reloj: Reloj;
}

/** La fila de la parcela con los animales que tiene, la carga que le pesan y la carga por hectárea. */
export function conCarga(
  fila: FilaDePotrero,
  grupos: GrupoDeAnimales[],
  { kgPorUnidadAnimal, dePastoreo }: { kgPorUnidadAnimal: number; dePastoreo: Set<string> },
): PotreroDto {
  const { cabezas, unidadesAnimal: unidades } = unidadesAnimal({ grupos, kgPorUnidadAnimal });
  return {
    ...fila,
    cabezas,
    unidadesAnimal: unidades,
    cargaUaPorHa: cargaPorHectarea(unidades, fila.superficieUtilM2),
    dePastoreo: dePastoreo.has(fila.parcelaId),
  };
}
