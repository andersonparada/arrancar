import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Cultivo } from '../../../dominio/cultivo.js';
import { datosDeCultivo } from '../../datos-de-cultivo.js';
import type { CultivoDto, SolicitudDeCultivo } from '../../dto/cultivo.dto.js';
import type { DependenciasDeCultivos } from './dependencias-de-cultivos.js';

export class CrearCultivo {
  constructor(private readonly dependencias: DependenciasDeCultivos) {}

  /**
   * @throws CultivoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeCultivo): Promise<CultivoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const cultivo = Cultivo.crear(Identificador.desde(operador.empresaId), datosDeCultivo(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(cultivo);
      return consultas.obtener(cultivo.id.valor);
    });
  }
}
