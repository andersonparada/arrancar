import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { CuadrillaDto, SolicitudDeCuadrilla, VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import { proyectarMontosDeCuadrilla, SIN_TARIFAS, tarifasSegunElPermiso } from '../../proyector-de-cuadrillas.js';
import type { DependenciasDeCuadrillas, Operador } from './dependencias-de-cuadrillas.js';

export class CrearCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /**
   * Registra una cuadrilla propia o de contratista.
   * @throws MontosSinPermiso, CuadrillaInvalida, RecursoNoEncontrado o RecursoDuplicado (nombre).
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeCuadrilla, vista: VistaDeCuadrilla): Promise<CuadrillaDto> {
    const { unidadDeTrabajo, repositorio, consultas, preparador, politicas } = this.dependencias;
    const { tarifaDesde: _tarifaDesde, ...datos } = tarifasSegunElPermiso(solicitud, vista, SIN_TARIFAS);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const encargadoObligatorio = await politicas.encargadoObligatorio(operador);
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const cuadrilla = Cuadrilla.crear(empresaId, datos, { encargadoObligatorio });
      await preparador.revisar({ operador, datos: cuadrilla.instantanea(), previos: null });
      await repositorio.agregar(cuadrilla);
      return proyectarMontosDeCuadrilla(await consultas.obtener(cuadrilla.id.valor), vista);
    });
  }
}
