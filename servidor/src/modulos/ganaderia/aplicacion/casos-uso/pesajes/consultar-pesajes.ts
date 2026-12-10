import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { gananciaReciente, gananciasDeLaSerie } from '../../../dominio/ganancia-diaria.js';
import type { FiltroDePesajes, HistorialDePesosDto, PesajeDto } from '../../dto/pesaje.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { DependenciasDePesajes } from './dependencias-de-pesajes.js';

export class ListarPesajes {
  constructor(private readonly dependencias: Pick<DependenciasDePesajes, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDePesajes): Promise<PesajeDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerPesaje {
  constructor(private readonly dependencias: Pick<DependenciasDePesajes, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, pesajeId: string): Promise<PesajeDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(pesajeId));
  }
}

export class HistorialDePesosDelAnimal {
  constructor(private readonly dependencias: DependenciasDePesajes) {}

  /**
   * Los pesajes del animal, del más antiguo al más reciente, cada uno con lo que ganó por día desde el anterior, y su
   * ganancia reciente (la última que se puede informar, con al menos 7 días de distancia).
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   */
  ejecutar(operador: Operador, animalId: string): Promise<HistorialDePesosDto> {
    const { unidadDeTrabajo, consultas, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await animalExistente(animales, animalId);
      const pesajes = await consultas.delAnimal(animalId);
      const puntos = pesajes.map(({ fecha, pesoKg }) => ({ fecha, pesoKg: Number(pesoKg) }));
      const ganancias = gananciasDeLaSerie(puntos);
      return {
        pesajes: pesajes.map((pesaje, i) => ({ ...pesaje, gananciaDiariaKg: ganancias[i] ?? null })),
        gananciaRecienteKg: gananciaReciente(puntos),
      };
    });
  }
}
