import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Jornalero } from '../../../dominio/jornalero.js';
import { datosDeJornalero } from '../../datos-de-jornalero.js';
import type { JornaleroDto, SolicitudDeJornalero } from '../../dto/jornalero.dto.js';
import { exigirTercero, type DependenciasDeJornaleros } from './dependencias-de-jornaleros.js';

export class CrearJornalero {
  constructor(private readonly dependencias: DependenciasDeJornaleros) {}

  /**
   * @throws JornaleroInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeJornalero): Promise<JornaleroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const jornalero = Jornalero.crear(Identificador.desde(operador.empresaId), datosDeJornalero(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirTercero(this.dependencias.terceros, solicitud.terceroId);
      await repositorio.agregar(jornalero);
      return consultas.obtener(jornalero.id.valor);
    });
  }
}
