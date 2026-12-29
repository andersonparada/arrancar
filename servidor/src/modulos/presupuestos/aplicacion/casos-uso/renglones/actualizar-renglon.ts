import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RenglonDto, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import {
  exigirRubroActivo,
  renglonDe,
  renglonLeido,
  type DependenciasDeRenglones,
} from './dependencias-de-renglones.js';

interface Solicitud {
  presupuestoId: string;
  renglonId: string;
  solicitud: SolicitudDeRenglon;
}

export class ActualizarRenglon {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /** @throws PresupuestoNoEditable, PresupuestoInvalido o RecursoNoEncontrado. */
  ejecutar(operador: Operador, { presupuestoId, renglonId, solicitud }: Solicitud): Promise<RenglonDto> {
    const { unidadDeTrabajo, repositorio, renglones, rubros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.exigirBorrador();
      const renglon = await renglonDe(this.dependencias, { presupuestoId, renglonId });
      const rubroAnterior = renglon.instantanea().rubroId;
      renglon.cambiarDatos(solicitud);
      presupuesto.exigirMes(solicitud.mes);
      if (solicitud.rubroId !== rubroAnterior) await exigirRubroActivo(rubros, solicitud.rubroId);
      await renglones.guardar(renglon);
      return renglonLeido(this.dependencias, presupuestoId, renglonId);
    });
  }
}
