import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CredencialIncorrecta } from '../../../../core/identidad/dominio/errores.js';
import { REGLAS_DE_ACCION } from '../../../dominio/acciones-autorizables.js';
import { AutorizacionRechazada } from '../../../dominio/errores-de-autorizaciones.js';
import type { AutorizacionConcedidaDto, SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { AutorizacionEmitida } from '../../puertos/puertos-de-autorizaciones.js';
import { Autorizantes, type Contexto } from './autorizantes.js';
import { aDto, datosAuditados, type DatosDeLaAutorizacion } from './datos-de-la-autorizacion.js';
import { RECURSO_DE_AUTORIZACIONES, type DependenciasDeAutorizaciones } from './dependencias-de-autorizaciones.js';
import { hashDeLaOperacion } from './hash-de-la-operacion.js';

type Rechazo = Error & { codigo?: string };

export class SolicitarAutorizacion {
  private readonly autorizantes: Autorizantes;

  constructor(private readonly dependencias: DependenciasDeAutorizaciones) {
    this.autorizantes = new Autorizantes(dependencias);
  }

  /**
   * Una segunda persona escribe su usuario y contraseña en el momento (§4.8): se verifica sin abrir sesión, se comprueba
   * que tenga el permiso y use la caja, y se guarda una autorización de un solo uso, ligada a la acción, la operación y
   * el monto, que vence en 2 minutos. Si quien pide es la misma persona, solo se autoaprueba en un negocio de una sola
   * persona (y no durante 30 días después de quitarle el acceso a otra, VU-P8). Todo intento queda en la auditoría.
   * @throws RecursoNoEncontrado si la caja no existe o el operador no la ve.
   * @throws CredencialIncorrecta o DemasiadosIntentosDeCredencial si la credencial no sirve.
   * @throws AutorizacionRechazada (sin permiso, sin acceso, autoaprobación no permitida o bloqueada).
   * @throws OperacionDeAutorizacionIncompleta si falta el hash o el fondo.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAutorizacion): Promise<AutorizacionConcedidaDto> {
    try {
      return await this.conceder(operador, solicitud);
    } catch (error) {
      if (error instanceof CredencialIncorrecta || error instanceof AutorizacionRechazada) {
        await this.dejarRastroDelRechazo({ operador, solicitud, autorizadorId: null, autoaprobada: false }, error);
      }
      throw error;
    }
  }

  private conceder(operador: Operador, solicitud: SolicitudDeAutorizacion): Promise<AutorizacionConcedidaDto> {
    const { unidadDeTrabajo, cajas, verificador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const caja = await cajas.obtener(solicitud.cajaId);
      const autorizadorId = await verificador.verificar({
        usuario: solicitud.usuario,
        contrasena: solicitud.contrasena,
        claveDeLimite: caja.id,
        solicitanteId: operador.usuarioId,
        empresaId: operador.empresaId,
        perteneceALaEmpresa: (usuarioId) => this.dependencias.accesos.trabajaEnLaEmpresa(usuarioId),
      });
      const autoaprobada = await this.comprobar(
        { operador, caja, regla: REGLAS_DE_ACCION[solicitud.accion] },
        autorizadorId,
      );
      const concedida = { solicitud, operador, autorizadorId, autoaprobada };
      const emitida = await this.guardar(concedida, hashDeLaOperacion(solicitud, autorizadorId));
      return aDto(emitida, concedida);
    });
  }

  /** @returns si la autorización es una autoaprobación. */
  private async comprobar(contexto: Contexto, autorizadorId: string): Promise<boolean> {
    await this.autorizantes.exigirQuePuedaAutorizar(contexto, autorizadorId);
    const autoaprobada = autorizadorId === contexto.operador.usuarioId;
    if (autoaprobada) await this.autorizantes.exigirQueSePuedaAutoaprobar(contexto);
    return autoaprobada;
  }

  private async guardar(
    concedida: DatosDeLaAutorizacion & { autorizadorId: string },
    hashDeOperacion: string,
  ): Promise<AutorizacionEmitida> {
    const { solicitud, operador, autorizadorId, autoaprobada } = concedida;
    const emitida = await this.dependencias.autorizaciones.emitir({
      empresaId: operador.empresaId,
      cajaId: solicitud.cajaId,
      accion: solicitud.accion,
      hashDeOperacion,
      monto: solicitud.monto,
      solicitadaPor: operador.usuarioId,
      autorizadaPor: autorizadorId,
      autoaprobada,
    });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: emitida.id,
      accion: 'autorizar',
      anterior: { resultado: 'concedida', ...datosAuditados(concedida) },
    });
    return emitida;
  }

  /** En su propia transacción: la de la solicitud se deshizo con el error, pero el intento debe quedar. */
  private dejarRastroDelRechazo(datos: DatosDeLaAutorizacion, error: Rechazo): Promise<void> {
    const { operador, solicitud } = datos;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_AUTORIZACIONES,
        registroId: solicitud.cajaId,
        accion: 'autorizar',
        motivo: error.codigo ?? null,
        anterior: { resultado: 'rechazada', ...datosAuditados(datos), usuarioEscrito: solicitud.usuario },
      }),
    );
  }
}
