import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { BajaDto, FichaDeBajaDto, FiltroDeBajas } from '../../dto/baja.dto.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';
import { bajaConSoporte, bajaSinSoporte, fichaDeBaja } from './fichas-de-bajas.js';

export class ListarBajas {
  constructor(private readonly dependencias: DependenciasDeBajas) {}

  /** Las bajas con su soporte; con `sinSoporte`, solo las vigentes que piden soporte y no lo tienen suficiente (Pendientes). */
  ejecutar(operador: Operador, filtro: FiltroDeBajas): Promise<BajaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const bajas = (await consultas.listar(filtro)).map(bajaConSoporte);
      return filtro.sinSoporte ? bajas.filter(bajaSinSoporte) : bajas;
    });
  }
}

export class ObtenerBaja {
  constructor(private readonly dependencias: DependenciasDeBajas) {}

  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, bajaId: string): Promise<FichaDeBajaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => fichaDeBaja(this.dependencias, operador, bajaId));
  }
}
