import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { SolicitudDeAnulacionDeArqueo } from '../../dto/arqueo.dto.js';
import { hashDeAnulacionDeArqueo } from '../movimientos/hash-de-operaciones-de-caja.js';
import { RECURSO_DE_ARQUEOS, type DependenciasDeArqueos } from './dependencias-de-arqueos.js';

export class AnularArqueo {
  constructor(private readonly dependencias: DependenciasDeArqueos) {}

  /**
   * Anula un arqueo del turno abierto. Lo anula otra persona (§4.8): hace falta su autorización, para que nadie pruebe
   * conteos hasta cuadrar. El arqueo se conserva anulado y queda en la auditoría tal como estaba, con lo esperado.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su caja. @throws MotivoObligatorio, TurnoNoAbierto.
   * @throws AutorizacionRequerida o AutorizacionInvalida si falta la autorización de otra persona o no sirve.
   * @throws ArqueoYaAnulado.
   */
  ejecutar(operador: Operador, arqueoId: string, solicitud: SolicitudDeAnulacionDeArqueo): Promise<void> {
    const { unidadDeTrabajo, arqueos, turnos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = exigirMotivo(solicitud.motivo);
      const arqueo = await arqueos.bloquear(arqueoId);
      if (!arqueo) throw new RecursoNoEncontrado('El arqueo');
      const propias = arqueo.instantanea();
      (await turnos.bloquear(propias.turnoId, 'compartir'))?.exigirAbierto();
      arqueo.exigirVigente();
      await this.consumirAutorizacion(operador, { arqueoId, cajaId: propias.cajaId, solicitud });
      const anterior = await consultas.obtener(arqueoId, { verEsperado: true });
      arqueo.anular();
      await arqueos.guardarAnulacion(arqueo, { anuladoPor: operador.usuarioId, motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_ARQUEOS,
        registroId: arqueoId,
        accion: 'anular',
        anterior,
        motivo,
      });
    });
  }

  private async consumirAutorizacion(
    operador: Operador,
    datos: { arqueoId: string; cajaId: string; solicitud: SolicitudDeAnulacionDeArqueo },
  ): Promise<void> {
    const { arqueoId, cajaId, solicitud } = datos;
    if (!solicitud.autorizacionId) throw new AutorizacionRequerida();
    const consumida = await this.dependencias.autorizaciones.consumir({
      autorizacionId: solicitud.autorizacionId,
      accion: 'anular_arqueo',
      cajaId,
      solicitadaPor: operador.usuarioId,
      monto: null,
      hashDeOperacion: hashDeAnulacionDeArqueo(cajaId, arqueoId),
    });
    if (!consumida) throw new AutorizacionInvalida();
  }
}
