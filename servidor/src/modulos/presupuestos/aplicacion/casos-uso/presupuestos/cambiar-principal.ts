import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import type { PresupuestoConRenglonesDto } from '../../dto/presupuesto.dto.js';
import {
  exigirMesesLibres,
  presupuestoExistente,
  type DependenciasDePresupuestos,
} from './dependencias-de-presupuestos.js';

interface Solicitud {
  presupuestoId: string;
  esPrincipal: boolean;
  motivo: string | null;
}

export class CambiarPrincipal {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /**
   * Marca o desmarca el presupuesto principal de sus meses, con motivo y auditoría.
   * @throws PresupuestoInvalido sin motivo o si es un borrador.
   */
  ejecutar(operador: Operador, solicitud: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { presupuestoId, esPrincipal, motivo } = solicitud;
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      if (presupuesto.instantanea().esPrincipal === esPrincipal) return consultas.obtener(presupuestoId);
      if (!motivo) throw new PresupuestoInvalido('Escriba el motivo del cambio de presupuesto principal.');
      const anterior = await consultas.obtener(presupuestoId);
      if (esPrincipal) await exigirMesesLibres(repositorio, presupuesto);
      presupuesto.marcarPrincipal(esPrincipal);
      await repositorio.guardar(presupuesto);
      await auditoria.registrar({
        recurso: 'presupuestos.presupuestos',
        registroId: presupuestoId,
        accion: 'corregir',
        anterior,
        motivo,
      });
      return consultas.obtener(presupuestoId);
    });
  }
}
