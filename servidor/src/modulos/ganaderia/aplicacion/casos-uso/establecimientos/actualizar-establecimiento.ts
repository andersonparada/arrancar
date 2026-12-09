import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstablecimientoDto, SolicitudDeEstablecimiento } from '../../dto/establecimiento.dto.js';
import { establecimientoExistente, type DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';
import { PrepararEstablecimiento } from './preparar-establecimiento.js';

interface CambioDeEstablecimiento {
  establecimientoId: string;
  solicitud: SolicitudDeEstablecimiento;
}

export class ActualizarEstablecimiento {
  private readonly preparar: PrepararEstablecimiento;

  constructor(private readonly dependencias: DependenciasDeEstablecimientos) {
    this.preparar = new PrepararEstablecimiento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa, o si la localidad o el tercero nuevos no se ven.
   * @throws EstablecimientoInvalido, CueInvalido, FechaFutura o EspecieNoHabilitada si no cumple las reglas.
   */
  ejecutar(operador: Operador, { establecimientoId, solicitud }: CambioDeEstablecimiento): Promise<EstablecimientoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const establecimiento = await establecimientoExistente(repositorio, establecimientoId);
      const anterior = await consultas.obtener(establecimientoId);
      establecimiento.cambiarDatos(await this.preparar.ejecutar(operador, solicitud, anterior));
      await repositorio.guardar(establecimiento);
      return consultas.obtener(establecimientoId);
    });
  }
}
