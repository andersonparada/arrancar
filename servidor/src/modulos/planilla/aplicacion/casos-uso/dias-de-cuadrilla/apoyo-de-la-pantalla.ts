import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import { filasDePersonas } from './filas-de-personas.js';
import { asuetosDelLugar, type AsuetoDelLugar } from './leer-descansos.js';
import { cuadrillaDelDia } from './revisar-el-dia.js';

export class ListarCuadrillasDelDia {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /** Con el solo permiso de anotar: no pide ver el catálogo de cuadrillas. */
  ejecutar(operador: Operador): Promise<dto.CuadrillaParaElDia[]> {
    const { unidadDeTrabajo, propuesta } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => propuesta.cuadrillas());
  }
}

export class ListarAsuetosDeLaSemana {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Los asuetos de la semana que empieza en `desde` en el lugar de la cuadrilla, también si es futura: la hoja se
   * imprime antes. Una cuadrilla que no es del alcance de quien pide no devuelve nada.
   */
  ejecutar(operador: Operador, datos: { cuadrillaId: string; desde: string }): Promise<AsuetoDelLugar[]> {
    const { unidadDeTrabajo, propuesta } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuadrilla = (await propuesta.cuadrillas()).find(({ id }) => id === datos.cuadrillaId);
      if (!cuadrilla) return [];
      const periodo = { desde: datos.desde, hasta: sumarDias(datos.desde, 6) };
      return asuetosDelLugar(this.dependencias, cuadrilla.localidadId, periodo);
    });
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
