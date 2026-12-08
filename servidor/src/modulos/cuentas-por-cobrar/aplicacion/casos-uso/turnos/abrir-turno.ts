import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import {
  AutorizacionInvalida,
  AutorizacionRequerida,
  CajaSinTurnos,
  ResponsableSinAccesoALaCaja,
  TurnoYaAbierto,
} from '../../../dominio/errores-de-turnos.js';
import { Turno } from '../../../dominio/turno.js';
import type { SolicitudDeTurno, TurnoDto } from '../../dto/turno.dto.js';
import { exigirCajaEncendida } from '../../exigir-caja-encendida.js';
import { veTodasLasCajas } from '../../ve-todas-las-cajas.js';
import { hashDeAceptacionDeTurno, CORRELATIVO_DE_TURNOS, type DependenciasDeTurnos } from './dependencias-de-turnos.js';

export class AbrirTurno {
  constructor(private readonly dependencias: DependenciasDeTurnos) {}

  /**
   * Abre el turno de una caja con su fondo inicial. Responde quien abre, o la persona que acepte con su credencial
   * (`aceptar_turno`, §4.8): nadie carga un faltante sobre un compañero sin que lo sepa. La fila de la caja queda
   * bloqueada para que no se inactive en el medio.
   * @throws FuncionNoDisponible si la empresa no tiene encendida la caja.
   * @throws RecursoNoEncontrado si la caja no existe o el operador no la ve.
   * @throws CajaSinTurnos si es la caja directa. @throws CajaInactiva si está inactiva.
   * @throws TurnoYaAbierto si la caja ya tiene un turno abierto.
   * @throws ResponsableSinAccesoALaCaja si el responsable no usa esa caja.
   * @throws AutorizacionRequerida o AutorizacionInvalida si responde otra persona y su aceptación falta o no sirve.
   * @throws TurnoInvalido si el fondo no es un monto válido.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTurno): Promise<TurnoDto> {
    const { unidadDeTrabajo, turnos, consultas, funciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirCajaEncendida(funciones);
      const caja = await this.cajaParaAbrir(solicitud.cajaId);
      if (await turnos.hayAbierto(solicitud.cajaId)) throw new TurnoYaAbierto();
      const responsableId = solicitud.responsableId ?? operador.usuarioId;
      await this.exigirResponsable(operador, { caja, solicitud, responsableId });
      const turno = await this.crearTurno(operador, { caja, solicitud, responsableId });
      await turnos.agregar(turno);
      return consultas.obtener(turno.id.valor);
    });
  }

  private async cajaParaAbrir(cajaId: string): Promise<Caja> {
    const caja = await this.dependencias.cajas.bloquear(Identificador.desde(cajaId), 'compartir');
    if (!caja) throw new RecursoNoEncontrado('La caja');
    if (caja.esDirecta) throw new CajaSinTurnos();
    if (!caja.activa) throw new CajaInactiva();
    return caja;
  }

  private async crearTurno(
    operador: Operador,
    { caja, solicitud, responsableId }: { caja: Caja; solicitud: SolicitudDeTurno; responsableId: string },
  ): Promise<Turno> {
    const { reloj, correlativos } = this.dependencias;
    const fechaDeOperacion = await reloj.hoy(operador);
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_TURNOS, fechaDeOperacion);
    return Turno.abrir({
      empresaId: Identificador.desde(operador.empresaId),
      cajaId: caja.id.valor,
      responsableId,
      fondoInicial: solicitud.fondoInicial,
      numero,
      anioDeNumero: anio,
      fechaDeOperacion,
    });
  }

  /** Quien responde trabaja en la empresa y usa la caja; si no es quien abre, además aceptó con su credencial. */
  private async exigirResponsable(
    operador: Operador,
    { caja, solicitud, responsableId }: { caja: Caja; solicitud: SolicitudDeTurno; responsableId: string },
  ): Promise<void> {
    if (responsableId === operador.usuarioId) return;
    if (!(await this.usaLaCaja(operador, { responsableId, cajaId: caja.id.valor }))) {
      throw new ResponsableSinAccesoALaCaja();
    }
    if (!solicitud.autorizacionId) throw new AutorizacionRequerida();
    const consumida = await this.dependencias.autorizaciones.consumirAceptacion({
      autorizacionId: solicitud.autorizacionId,
      cajaId: caja.id.valor,
      autorizadaPor: responsableId,
      solicitadaPor: operador.usuarioId,
      hashDeOperacion: hashDeAceptacionDeTurno({
        cajaId: caja.id.valor,
        responsableId,
        fondoInicial: solicitud.fondoInicial,
      }),
    });
    if (!consumida) throw new AutorizacionInvalida();
  }

  private async usaLaCaja(operador: Operador, datos: { responsableId: string; cajaId: string }): Promise<boolean> {
    const { accesos, permisosDeUsuario } = this.dependencias;
    if (!(await accesos.trabajaEnLaEmpresa(datos.responsableId))) return false;
    if (await accesos.tieneAsignada(datos.responsableId, datos.cajaId)) return true;
    return veTodasLasCajas(await permisosDeUsuario.enCuenta(datos.responsableId, operador.cuentaId));
  }
}
