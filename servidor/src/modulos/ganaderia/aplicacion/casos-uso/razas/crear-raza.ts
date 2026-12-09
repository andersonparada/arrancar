import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { Raza } from '../../../dominio/raza.js';
import { datosDeRaza } from '../../datos-de-raza.js';
import type { RazaDto, SolicitudDeRaza } from '../../dto/raza.dto.js';
import type { DependenciasDeRazas } from './dependencias-de-razas.js';

export class CrearRaza {
  constructor(private readonly dependencias: DependenciasDeRazas) {}

  /**
   * @throws RazaInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws EspecieNoHabilitada si la empresa no maneja la especie.
   * @throws RecursoDuplicado si repite el nombre dentro de la especie.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRaza): Promise<RazaDto> {
    const { unidadDeTrabajo, repositorio, consultas, configuracion } = this.dependencias;
    const raza = Raza.crear(Identificador.desde(operador.empresaId), datosDeRaza(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
      await repositorio.agregar(raza);
      return consultas.obtener(raza.id.valor);
    });
  }
}
