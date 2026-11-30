import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CajaConTurnoAbierto } from '../../../dominio/errores-de-cajas.js';
import { datosDeCaja } from '../../datos-de-caja.js';
import type { CajaDto, SolicitudDeCaja } from '../../dto/caja.dto.js';
import { cajaExistente, type DependenciasDeCajas } from './dependencias-de-cajas.js';

interface CambioDeCaja {
  cajaId: string;
  solicitud: SolicitudDeCaja;
}

export class ActualizarCaja {
  constructor(private readonly dependencias: DependenciasDeCajas) {}

  /**
   * Inactivar o reactivar queda en la auditoría. La fila de la caja se bloquea mientras se decide, así nadie abre un
   * turno en el medio.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve, o si la localidad o la bodega no existen.
   * @throws CajaDirectaIntocable si es la caja directa.
   * @throws CajaConTurnoAbierto si tiene un turno abierto y se inactiva.
   */
  ejecutar(operador: Operador, { cajaId, solicitud }: CambioDeCaja): Promise<CajaDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, turnos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const caja = await cajaExistente(repositorio, { id: cajaId, modo: 'actualizar' });
      caja.exigirQueSeaEditable();
      const anterior = await consultas.obtener(cajaId);
      await consultas.exigirReferencias(solicitud);
      if (anterior.activa && !solicitud.activa && (await turnos.hayAbierto(cajaId))) throw new CajaConTurnoAbierto();
      caja.cambiarDatos(datosDeCaja(solicitud));
      await repositorio.guardar(caja);
      await auditarCambioDeEstado(auditoria, {
        recurso: 'cuentas-por-cobrar.cajas',
        registroId: cajaId,
        anterior,
        activoAntes: anterior.activa,
        activoDespues: solicitud.activa,
      });
      return consultas.obtener(cajaId);
    });
  }
}
