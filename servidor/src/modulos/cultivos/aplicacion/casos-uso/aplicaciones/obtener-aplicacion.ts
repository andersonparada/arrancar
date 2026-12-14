import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionDto, VistaDeAplicaciones } from '../../dto/aplicacion.dto.js';
import type { DependenciasDeAplicaciones } from './dependencias-de-aplicaciones.js';
import { aplicacionParaVer } from './recortar-aplicacion.js';

export class ObtenerAplicacion {
  constructor(private readonly dependencias: DependenciasDeAplicaciones) {}

  /**
   * Una aplicación con sus insumos, sin dinero si el operador no tiene `costos.ver`.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad ni su bodega.
   */
  ejecutar(operador: Operador, entrada: { aplicacionId: string; vista: VistaDeAplicaciones }): Promise<AplicacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      aplicacionParaVer(await consultas.obtener(entrada.aplicacionId), entrada.vista),
    );
  }
}
