import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { filasDePersonas } from './filas-de-personas.js';
import { cuadrillaDelDia } from './revisar-el-dia.js';

export class ListarCuadrillasDelDia {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /** Con el solo permiso de anotar: no pide ver el catálogo de cuadrillas. */
  ejecutar(operador: Operador): Promise<dto.CuadrillaParaElDia[]> {
    const { unidadDeTrabajo, propuesta } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => propuesta.cuadrillas());
  }
}

/** Con menos letras, la búsqueda sería la lista de toda la gente. */
const LETRAS_MINIMAS = 2;

export class BuscarPersonasDelDia {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Quien ya está contratado ese día y no salió en la propuesta (otra cuadrilla, otra finca). No viene marcado.
   * @throws RecursoNoEncontrado, JornadaEnFechaFutura, FechaFueraDeLaCuadrilla…
   */
  ejecutar(
    operador: Operador,
    { buscar, ...consulta }: dto.ConsultaDeLaPantalla & { buscar: string },
  ): Promise<dto.PersonaDeLaPantalla[]> {
    const { unidadDeTrabajo, propuesta } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cuadrillaDelDia(this.dependencias, operador, consulta);
      const texto = buscar.trim();
      if (texto.length < LETRAS_MINIMAS) return [];
      const ids = await propuesta.contratadosQueCoinciden(texto, consulta.fecha);
      const coinciden = ids.map((trabajadorId) => ({ trabajadorId, prestado: true, contratado: true }));
      return (await filasDePersonas(this.dependencias, coinciden, consulta.fecha)).personas;
    });
  }
}
