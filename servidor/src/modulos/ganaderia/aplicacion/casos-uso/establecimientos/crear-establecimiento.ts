import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Establecimiento } from '../../../dominio/establecimiento.js';
import type { EstablecimientoDto, SolicitudDeEstablecimiento } from '../../dto/establecimiento.dto.js';
import type { DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';
import { PrepararEstablecimiento } from './preparar-establecimiento.js';

export class CrearEstablecimiento {
  private readonly preparar: PrepararEstablecimiento;

  constructor(private readonly dependencias: DependenciasDeEstablecimientos) {
    this.preparar = new PrepararEstablecimiento(dependencias);
  }

  /**
   * @throws EstablecimientoInvalido, CueInvalido o FechaFutura si no cumple las reglas del dominio.
   * @throws EspecieNoHabilitada si la empresa no maneja alguna de las especies.
   * @throws RecursoNoEncontrado si la localidad o el tercero no existen o el operador no los ve.
   * @throws RecursoDuplicado si la localidad ya tiene establecimiento o el CUE ya está registrado.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeEstablecimiento): Promise<EstablecimientoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = await this.preparar.ejecutar(operador, solicitud);
      const establecimiento = Establecimiento.crear(Identificador.desde(operador.empresaId), datos);
      await repositorio.agregar(establecimiento);
      return consultas.obtener(establecimiento.id.valor);
    });
  }
}
