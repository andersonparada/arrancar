import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { estaEnRetiro, retiroMasLargo } from '../../../dominio/retiro.js';
import type {
  AnimalEnRetiroDto,
  AplicacionDto,
  FiltroDeAplicaciones,
  FiltroDeEnRetiro,
  SanidadDelAnimalDto,
} from '../../dto/aplicacion-sanitaria.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';

type Lectura = Pick<DependenciasDeSanidad, 'unidadDeTrabajo' | 'consultas'>;

export class ListarAplicaciones {
  constructor(private readonly dependencias: Lectura) {}

  /** De la más reciente a la más antigua, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeAplicaciones): Promise<AplicacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerAplicacion {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, aplicacionId: string): Promise<AplicacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(aplicacionId));
  }
}

export class AnimalesEnRetiro {
  constructor(private readonly dependencias: Lectura & Pick<DependenciasDeSanidad, 'reloj'>) {}

  /** Los animales que siguen en retiro hoy (de leche, de carne o de cualquiera), de las fincas que el operador ve. */
  ejecutar(operador: Operador, filtro: FiltroDeEnRetiro): Promise<AnimalEnRetiroDto[]> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => consultas.enRetiro(await reloj.hoy(operador), filtro));
  }
}

export class SanidadDelAnimal {
  constructor(private readonly dependencias: DependenciasDeSanidad) {}

  /**
   * Las aplicaciones del animal y hasta cuándo sigue en retiro de leche y de carne (la que más dura entre las
   * vigentes; las anuladas no cuentan).
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   */
  ejecutar(operador: Operador, animalId: string): Promise<SanidadDelAnimalDto> {
    const { unidadDeTrabajo, consultas, animales, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await animalExistente(animales, animalId);
      const aplicaciones = await consultas.delAnimal(animalId);
      const vigentes = aplicaciones.filter((a) => a.estado === 'vigente');
      const retiroDeLecheHasta = retiroMasLargo(vigentes.map((a) => a.retiroDeLecheHasta));
      const retiroDeCarneHasta = retiroMasLargo(vigentes.map((a) => a.retiroDeCarneHasta));
      const hoy = await reloj.hoy(operador);
      return {
        aplicaciones,
        retiroDeLecheHasta,
        retiroDeCarneHasta,
        enRetiroDeLeche: estaEnRetiro(retiroDeLecheHasta, hoy),
        enRetiroDeCarne: estaEnRetiro(retiroDeCarneHasta, hoy),
      };
    });
  }
}
