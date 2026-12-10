import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionDto, FiltrosDeAplicaciones, VistaDeAplicaciones } from '../../dto/aplicacion.dto.js';
import type { DependenciasDeAplicaciones } from './dependencias-de-aplicaciones.js';
import { aplicacionParaVer } from './recortar-aplicacion.js';

export class ListarAplicaciones {
  constructor(private readonly dependencias: DependenciasDeAplicaciones) {}

  /** Las aplicaciones que el operador ve (localidad y bodega), sin dinero si no tiene `costos.ver`. */
  ejecutar(
    operador: Operador,
    entrada: { filtros: FiltrosDeAplicaciones; vista: VistaDeAplicaciones },
  ): Promise<AplicacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const aplicaciones = await consultas.listar(entrada.filtros);
      return aplicaciones.map((aplicacion) => aplicacionParaVer(aplicacion, entrada.vista));
    });
  }
}
