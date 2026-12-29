import { randomUUID } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { lineasDeCambio } from '../../../dominio/cambios.js';
import { CambioDePresupuestoRechazado, PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import type { PresupuestoConRenglonesDto, SolicitudDeCambio } from '../../dto/presupuesto.dto.js';
import type { RenglonConVigente } from '../../puertos/repositorio-renglones.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';

export interface DependenciasDeCambios extends DependenciasDePresupuestos {
  /** `presupuestos.cambios.exigir_motivo` de la empresa. */
  exigirMotivo: (operador: Operador) => Promise<boolean>;
}

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeCambio;
}

function renglonDelCambio(renglones: readonly RenglonConVigente[], id: string): RenglonConVigente {
  const renglon = renglones.find((candidato) => candidato.id === id);
  if (!renglon) throw new RecursoNoEncontrado('El renglón');
  return renglon;
}

export class RegistrarCambio {
  constructor(private readonly dependencias: DependenciasDeCambios) {}

  /**
   * Amplía, reduce o traslada en un presupuesto aprobado, sin tocar lo original.
   * @throws CambioDePresupuestoRechazado si no está aprobado o algún renglón quedaría bajo cero.
   * @throws PresupuestoInvalido si falta el motivo que la empresa exige.
   */
  ejecutar(operador: Operador, { presupuestoId, solicitud }: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      if (presupuesto.instantanea().estado !== 'aprobado')
        throw new CambioDePresupuestoRechazado('Solo un presupuesto aprobado se amplía, se reduce o se traslada.');
      if (!solicitud.motivo && (await this.dependencias.exigirMotivo(operador)))
        throw new PresupuestoInvalido('Escriba el motivo del cambio.');
      const anterior = await consultas.obtener(presupuestoId);
      await this.anotar(presupuestoId, solicitud);
      await auditoria.registrar({
        recurso: 'presupuestos.presupuestos',
        registroId: presupuestoId,
        accion: 'corregir',
        anterior,
        motivo: solicitud.motivo,
      });
      return consultas.obtener(presupuestoId);
    });
  }

  private async anotar(presupuestoId: string, solicitud: SolicitudDeCambio): Promise<void> {
    const { renglones } = this.dependencias;
    const actuales = await renglones.dePresupuesto(presupuestoId);
    const { clase, renglonId, renglonDestinoId, monto, motivo } = solicitud;
    const lineas = lineasDeCambio({
      clase,
      monto,
      renglon: renglonDelCambio(actuales, renglonId),
      destino: renglonDestinoId ? renglonDelCambio(actuales, renglonDestinoId) : undefined,
      trasladoId: randomUUID(),
    });
    await renglones.agregarCambios(lineas, motivo);
  }
}
