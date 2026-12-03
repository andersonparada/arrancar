import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { Fierro } from '../../../dominio/fierro.js';
import { datosDeFierro } from '../../datos-de-fierro.js';
import type { FierroDto, SolicitudDeFierro } from '../../dto/fierro.dto.js';
import type { DependenciasDeFierros } from './dependencias-de-fierros.js';

export class CrearFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /**
   * @throws FierroInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws FechaFutura si la fecha de registro es posterior a hoy.
   * @throws RecursoDuplicado si repite el nombre o el número de registro.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeFierro): Promise<FierroDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj } = this.dependencias;
    const fierro = Fierro.crear(Identificador.desde(operador.empresaId), datosDeFierro(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fechaDeRegistro, await reloj.hoy(operador), 'Fecha de registro');
      await repositorio.agregar(fierro);
      return consultas.obtener(fierro.id.valor);
    });
  }
}
