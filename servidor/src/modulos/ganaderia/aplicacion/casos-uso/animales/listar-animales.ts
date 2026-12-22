import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ultimoPesoDe } from '../../../dominio/avance-de-peso.js';
import type { AnimalDto, AnimalEnListaDto, CabezasPorCategoriaDto, FiltroDeAnimales } from '../../dto/animal.dto.js';
import type { PesosPorId } from '../../puertos/pesos-recientes.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

type Necesarias = Pick<DependenciasDeAnimales, 'unidadDeTrabajo' | 'consultas' | 'pesos' | 'permisos'>;

/** Máximo de animales por página: el hato puede tener miles y el buscador se pide desde el celular. */
export const MAXIMO_POR_PAGINA = 1000;

const SIN_PERMISO_DE_PESOS = {
  verPesos: false,
  ultimoPesoKg: null,
  fechaDelUltimoPeso: null,
  gananciaDiariaKg: null,
};

function conUltimoPeso(animal: AnimalDto, pesos: PesosPorId): AnimalEnListaDto {
  const { fecha, pesoKg, gananciaDiariaKg } = ultimoPesoDe(pesos[animal.id] ?? []);
  return {
    ...animal,
    verPesos: true,
    ultimoPesoKg: pesoKg === null ? null : pesoKg.toFixed(2),
    fechaDelUltimoPeso: fecha,
    gananciaDiariaKg,
  };
}

/**
 * Los animales que el operador ve (los de sus fincas), filtrados y ordenados por arete. Su último peso y su ganancia
 * solo salen con `ganaderia.pesajes.ver`; sin él ni se leen los pesajes.
 */
export class ListarAnimales {
  constructor(private readonly dependencias: Necesarias) {}

  ejecutar(operador: Operador, filtro: FiltroDeAnimales = {}): Promise<AnimalEnListaDto[]> {
    const { unidadDeTrabajo, consultas, permisos } = this.dependencias;
    const limite = Math.min(filtro.limite ?? MAXIMO_POR_PAGINA, MAXIMO_POR_PAGINA);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animales = await consultas.listar({ estado: 'en_hato', ...filtro, limite });
      if (await permisos.tiene(operador, 'ganaderia.pesajes.ver')) return this.conPesos(animales);
      return animales.map((animal) => ({ ...animal, ...SIN_PERMISO_DE_PESOS }));
    });
  }

  private async conPesos(animales: AnimalDto[]): Promise<AnimalEnListaDto[]> {
    const recientes = await this.dependencias.pesos.deLosAnimales(animales.map((animal) => animal.id));
    return animales.map((animal) => conUltimoPeso(animal, recientes));
  }

  /** Cuántas cabezas hay de cada categoría con los filtros del hato (sin paginar: cuenta todo el hato visible). */
  cabezasPorCategoria(operador: Operador, filtro: FiltroDeAnimales = {}): Promise<CabezasPorCategoriaDto[]> {
    const { limite: _limite, desplazamiento: _desplazamiento, ...sinPagina } = filtro;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.consultas.cabezasPorCategoria({ estado: 'en_hato', ...sinPagina }),
    );
  }

  /** Todo el hato en el hato, sin el límite de las páginas: es lo que se lleva el Excel (permiso `exportar`). */
  paraExcel(operador: Operador): Promise<AnimalDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.consultas.listar({ estado: 'en_hato' }),
    );
  }
}
