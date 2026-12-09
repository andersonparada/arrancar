import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SoloSeReabreElUltimoTurno } from '../../../dominio/errores-de-turnos.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { TurnoDto } from '../../dto/turno.dto.js';
import {
  RECURSO_DE_ARQUEOS,
  RECURSO_DE_TURNOS,
  type DependenciasDeArqueos,
} from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

const LARGO_MAXIMO_DEL_MOTIVO = 300;

export class ReabrirTurno extends CasoDeUsoConFuncion<{ turnoId: string; solicitud: { motivo: string } }, TurnoDto> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /**
   * Reabre el último turno de su caja, con su motivo. Su arqueo de cierre se anula con él (el conteo ya no vale), y
   * quedan en la auditoría el turno con su foto de cierre y el arqueo anulado, en la misma transacción.
   * @throws RecursoNoEncontrado si el turno no existe o el operador no ve su caja. @throws MotivoObligatorio.
   * @throws TurnoNoEstaCerrado. @throws SoloSeReabreElUltimoTurno si la caja tiene un turno posterior.
   */
  protected async correr(
    operador: Operador,
    { turnoId, solicitud }: { turnoId: string; solicitud: { motivo: string } },
  ): Promise<TurnoDto> {
    const { turnos, consultasDeTurnos, auditoria } = this.dependencias;
    const motivo = exigirMotivo(solicitud.motivo);
    const turno = await turnos.bloquear(turnoId, 'actualizar');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    const anterior = {
      turno: await consultasDeTurnos.obtener(turnoId),
      cierre: await consultasDeTurnos.fotoDeCierre(turnoId),
    };
    turno.reabrir();
    if ((await turnos.ultimoDeLaCaja(turno.instantanea().cajaId)) !== turnoId) throw new SoloSeReabreElUltimoTurno();
    await this.anularElArqueoDeCierre(operador, { turnoId, motivo });
    await turnos.guardarReapertura(turno);
    await auditoria.registrar({
      recurso: RECURSO_DE_TURNOS,
      registroId: turnoId,
      accion: 'reabrir',
      anterior,
      motivo,
    });
    return consultasDeTurnos.obtener(turnoId);
  }

  private async anularElArqueoDeCierre(operador: Operador, datos: { turnoId: string; motivo: string }): Promise<void> {
    const { arqueos, consultas, auditoria } = this.dependencias;
    const arqueo = await arqueos.deCierreVigente(datos.turnoId);
    if (!arqueo) return;
    const anterior = await consultas.obtener(arqueo.id.valor, { verEsperado: true });
    arqueo.anular();
    const motivo = `Reapertura del turno: ${datos.motivo}`.slice(0, LARGO_MAXIMO_DEL_MOTIVO);
    await arqueos.guardarAnulacion(arqueo, { anuladoPor: operador.usuarioId, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_ARQUEOS,
      registroId: arqueo.id.valor,
      accion: 'anular',
      anterior,
      motivo,
    });
  }
}
