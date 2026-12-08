import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ArqueoDesactualizado } from '../../../dominio/errores-de-arqueos.js';
import { TurnoConArqueoPendiente } from '../../../dominio/errores-de-turnos.js';
import { fotoDeCierreDe } from '../../../dominio/foto-de-cierre.js';
import type { TurnoDto } from '../../dto/turno.dto.js';
import {
  RECURSO_DE_TURNOS,
  esperadoActual,
  type DependenciasDeArqueos,
} from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export class CerrarTurno extends CasoDeUsoConFuncion<string, TurnoDto> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /**
   * Cierra el turno con su arqueo de cierre vigente y deja una foto de los totales (en la auditoría también). Toma el
   * bloqueo del turno para que ninguna venta ni movimiento entre mientras se cierra. Si el efectivo o los cheques cambiaron
   * después del arqueo, se rechaza: hay que contar otra vez.
   * @throws RecursoNoEncontrado si el turno no existe o el operador no ve su caja. @throws TurnoNoAbierto.
   * @throws TurnoConArqueoPendiente si falta el arqueo de cierre. @throws ArqueoDesactualizado.
   */
  protected async correr(operador: Operador, turnoId: string): Promise<TurnoDto> {
    const { turnos, arqueos, consultasDeTurnos, auditoria } = this.dependencias;
    const turno = await turnos.bloquear(turnoId, 'actualizar');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    turno.exigirAbierto();
    const arqueo = (await arqueos.deCierreVigente(turnoId))?.instantanea();
    if (!arqueo) throw new TurnoConArqueoPendiente();
    const { esperado, partidas } = await esperadoActual(this.dependencias, turno);
    if (
      esperado.efectivoEnCentavos !== arqueo.efectivoEsperadoEnCentavos ||
      esperado.chequesEnCentavos !== arqueo.chequesEsperadosEnCentavos
    ) {
      throw new ArqueoDesactualizado();
    }
    const foto = fotoDeCierreDe(arqueo, {
      fondoInicialEnCentavos: turno.instantanea().fondoInicialEnCentavos,
      partidas,
    });
    turno.cerrar();
    await turnos.guardarCierre(turno, foto);
    await auditoria.registrar({ recurso: RECURSO_DE_TURNOS, registroId: turnoId, accion: 'cerrar', anterior: foto });
    return consultasDeTurnos.obtener(turnoId);
  }
}
