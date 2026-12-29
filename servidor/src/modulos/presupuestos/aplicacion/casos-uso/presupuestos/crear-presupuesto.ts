import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Presupuesto } from '../../../dominio/presupuesto.js';
import type { PresupuestoConRenglonesDto, SolicitudDePresupuesto } from '../../dto/presupuesto.dto.js';
import type { DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

export class CrearPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /** Nace en borrador. @throws PresupuestoInvalido si no cumple las reglas. */
  ejecutar(operador: Operador, solicitud: SolicitudDePresupuesto): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const presupuesto = Presupuesto.crear(Identificador.desde(operador.empresaId), solicitud);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(presupuesto);
      return consultas.obtener(presupuesto.id.valor);
    });
  }
}
