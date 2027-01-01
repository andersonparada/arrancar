import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/produccion-correcciones.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { CorreccionesDePesoDelPeriodo } from '../aplicacion/reportes/puertos-de-reportes.js';

/** Las correcciones de peso viven en Producción; apagada, lo que hizo sigue saliendo en el reporte. */
export class CorreccionesDePesoEnMediador implements CorreccionesDePesoDelPeriodo {
  async delPeriodo(
    operador: Operador,
    { desde, hasta, paraExportar }: { desde: string; hasta: string; paraExportar?: boolean },
  ) {
    const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'inventarios.correcciones_de_peso', {
      ...{ desde, hasta, paraExportar },
    });
    return respuestas.flatMap(({ respuesta }) => respuesta);
  }
}
