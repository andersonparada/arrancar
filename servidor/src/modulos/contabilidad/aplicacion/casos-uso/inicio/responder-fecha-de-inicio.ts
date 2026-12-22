import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  inicios: RepositorioInicios;
}

/**
 * Responde la pregunta de Cultivos al asignar un costo (`contabilidad.fecha_de_inicio`): la fecha de inicio de la
 * contabilidad de la empresa, o `null` si todavía no la tiene. Solo lee.
 */
export class ResponderFechaDeInicio {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<{ fecha: string } | null> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener();
      return inicio ? { fecha: inicio.fecha } : null;
    });
  }
}
