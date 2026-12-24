import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeAutorizacion } from '../../../dominio/embargos/datos-de-autorizacion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { enLaBandeja } from './autorizaciones-en-la-bandeja.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

export class ListarAutorizaciones {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** Las solicitudes que el usuario alcanza a ver, la más reciente primero. */
  ejecutar(operador: Operador, datos: { estado: EstadoDeAutorizacion | null; vista: VistaDeDescuentos }) {
    exigirPermisosDeEmbargos(datos.vista);
    const { unidadDeTrabajo, autorizaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      enLaBandeja(this.dependencias, operador, await autorizaciones.listar(datos.estado)),
    );
  }
}
