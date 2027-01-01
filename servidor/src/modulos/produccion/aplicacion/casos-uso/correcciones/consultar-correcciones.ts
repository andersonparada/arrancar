import { CorreccionNoEncontrada } from '../../errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeCorreccion } from '../../../dominio/correccion.js';
import { correccionSegunLaVista, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { CorreccionGuardada } from '../../puertos/repositorio-de-correcciones.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { pedidasDe, RevisorDeCorrecciones } from './revisar-correccion.js';

export class ListarCorrecciones {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  ejecutar(
    operador: Operador,
    filtros: { estado?: EstadoDeCorreccion; ordenId?: string },
    vista: VistaDeCorrecciones,
  ): Promise<CorreccionDto[]> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await correcciones.listar(filtros)).map((correccion) => correccionSegunLaVista(correccion, vista)),
    );
  }
}

/**
 * La ficha. La de una pendiente, para quien ve todas las bodegas, lleva los avisos de hoy y la huella que se devuelve
 * al aprobar; a los demás no se les revela nada de otras bodegas.
 */
export class ObtenerCorreccion {
  private readonly revisor: RevisorDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.revisor = new RevisorDeCorrecciones(dependencias);
  }

  /** @throws CorreccionNoEncontrada y, si ya no se puede aprobar, los de la revisión. */
  ejecutar(operador: Operador, correccionId: string, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const correccion = await correcciones.buscar(correccionId);
      if (!correccion) throw new CorreccionNoEncontrada();
      const dto = correccionSegunLaVista(correccion, vista);
      if (correccion.estado !== 'pedida' || !vista.veTodasLasBodegas) return dto;
      return { ...dto, ...(await this.revisada(operador, correccion)) };
    });
  }

  private async revisada(operador: Operador, correccion: CorreccionGuardada) {
    const lote = await this.dependencias.correcciones.lote(correccion.ordenId);
    const { avisos, huella } = await this.revisor.revisar(operador, {
      ...{ lote: lote!, pedidas: pedidasDe(correccion), boletaArchivoId: correccion.boletaArchivoId, bloquear: false },
    });
    return { avisos, huella };
  }
}
