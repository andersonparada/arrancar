import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PresupuestoConRenglonesDto, SolicitudDePresupuesto } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

interface CambioDePresupuesto {
  presupuestoId: string;
  solicitud: SolicitudDePresupuesto;
}

export class ActualizarPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws PresupuestoNoEditable si ya se aprobó.
   * @throws PresupuestoInvalido si algún renglón quedaría fuera de sus meses.
   */
  ejecutar(operador: Operador, { presupuestoId, solicitud }: CambioDePresupuesto): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, renglones, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.cambiarDatos(solicitud);
      const actuales = await renglones.dePresupuesto(presupuestoId);
      actuales.forEach(({ renglon }) => presupuesto.exigirMes(renglon.instantanea().mes));
      await repositorio.guardar(presupuesto);
      return consultas.obtener(presupuestoId);
    });
  }
}
