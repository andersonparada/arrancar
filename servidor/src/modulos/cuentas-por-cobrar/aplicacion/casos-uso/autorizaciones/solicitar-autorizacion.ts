import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CredencialIncorrecta } from '../../../../core/identidad/dominio/errores.js';
import type { AccionSolicitable } from '../../../dominio/acciones-autorizables.js';
import { QuienPuedeAutorizar } from '../../apoyo/autorizaciones/quien-puede-autorizar.js';
import { AutorizacionRechazada } from '../../../dominio/errores-de-autorizaciones.js';
import type { AutorizacionConcedidaDto, SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { AutorizacionEmitida } from '../../puertos/puertos-de-autorizaciones.js';
import { ExcepcionDelDueno } from '../../apoyo/devoluciones/excepcion-del-dueno.js';
import { Autorizantes, type Contexto } from '../../apoyo/autorizaciones/autorizantes.js';
import {
  aDto,
  datosAuditados,
  type DatosDeLaAutorizacion,
} from '../../apoyo/autorizaciones/datos-de-la-autorizacion.js';
import {
  RECURSO_DE_AUTORIZACIONES,
  type DependenciasDeAutorizaciones,
} from '../../apoyo/autorizaciones/dependencias-de-autorizaciones.js';
import { hashDeLaOperacion } from '../../apoyo/autorizaciones/hash-de-la-operacion.js';
import { conLaAnulacionDeVenta } from '../../apoyo/autorizaciones/operacion-con-anulacion-de-venta.js';
import { conLaCorreccionDeDeposito } from '../../apoyo/autorizaciones/operacion-con-correccion-de-deposito.js';
import { conElCobroDirecto } from '../../apoyo/autorizaciones/operacion-con-cobro-directo.js';
import { conLaDevolucion } from '../../apoyo/autorizaciones/operacion-con-devolucion.js';
import { conLaRebaja } from '../../apoyo/autorizaciones/operacion-con-rebaja.js';
import { conLaDevolucionDeVenta } from '../../apoyo/autorizaciones/operacion-con-devolucion-de-venta.js';
import { conLoVencido } from '../../apoyo/autorizaciones/operacion-con-vencidos.js';
import { escribePrecioEn } from '../../apoyo/ventas/permiso-del-precio.js';

type Rechazo = Error & { codigo?: string };
type Pedido = { contexto: Contexto; accion: AccionSolicitable };

export class SolicitarAutorizacion extends CasoDeUsoConFuncion<
  SolicitudDeAutorizacion,
  AutorizacionConcedidaDto,
  boolean
> {
  readonly requisito = exento(
    'La segunda persona también se pide con la caja directa, sin importar la función encendida',
  );
  private readonly autorizantes: Autorizantes;
  private readonly dueno: ExcepcionDelDueno;
  private readonly quien: QuienPuedeAutorizar;

  constructor(private readonly dependencias: DependenciasDeAutorizaciones) {
    super(dependencias.guardia);
    this.autorizantes = new Autorizantes(dependencias);
    this.quien = new QuienPuedeAutorizar(dependencias);
    this.dueno = new ExcepcionDelDueno(dependencias);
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
  override async ejecutar(operador: Operador, solicitud: SolicitudDeAutorizacion): Promise<AutorizacionConcedidaDto> {
    try {
      return await super.ejecutar(operador, solicitud);
    } catch (error) {
      if (error instanceof CredencialIncorrecta || error instanceof AutorizacionRechazada) {
        await this.dejarRastroDelRechazo({ operador, solicitud, autorizadorId: null, autoaprobada: false }, error);
      }
      throw error;
    }
  }

  /** Solo una venta con lote vencido y precio escrito necesita saber si quien pide puede escribirlo. */
  protected override antesDeAbrir(operador: Operador, { vencidos }: SolicitudDeAutorizacion): Promise<boolean> {
    const lineas = vencidos?.tipo === 'venta' ? vencidos.lineas : [];
    return escribePrecioEn(this.dependencias.permisosDeUsuario, operador, lineas);
  }

  protected async correr(
    operador: Operador,
    pedida: SolicitudDeAutorizacion,
    escribePrecio: boolean,
  ): Promise<AutorizacionConcedidaDto> {
    const { cajas, verificador } = this.dependencias;
    const { solicitud, vetables } = await this.completar(operador, { solicitud: pedida, escribePrecio });
    const caja = await cajas.obtener(solicitud.cajaId);
    const autorizadorId = await verificador.verificar({
      usuario: solicitud.usuario,
      contrasena: solicitud.contrasena,
      claveDeLimite: caja.id,
      solicitanteId: operador.usuarioId,
      empresaId: operador.empresaId,
      perteneceALaEmpresa: (usuarioId) => this.dependencias.accesos.trabajaEnLaEmpresa(usuarioId),
    });
    const { regla, hash, monto } = await conLaDevolucion(this.dependencias.devoluciones, operador, solicitud);
    const esElDueno = await this.seAutorizaElDueno(operador, { autorizadorId, solicitud });
    const contexto = await this.conVetados({ operador, caja, regla }, vetables);
    const autoaprobada = esElDueno || (await this.comprobar({ contexto, accion: solicitud.accion }, autorizadorId));
    const concedida = { solicitud: { ...solicitud, monto }, operador, autorizadorId, autoaprobada };
    const emitida = await this.guardar(concedida, hash ?? hashDeLaOperacion(solicitud, autorizadorId));
    return aDto(emitida, concedida);
  }

  /** Lo que el servidor calcula de la operación: huella, monto y, al anular sin caja, la acción. */
  private async completar(operador: Operador, pedido: { solicitud: SolicitudDeAutorizacion; escribePrecio: boolean }) {
    const { vencidos, reloj } = this.dependencias;
    const conDirecto = await conElCobroDirecto(reloj, operador, await conLoVencido(vencidos, operador, pedido));
    const corregida = await conLaCorreccionDeDeposito(this.dependencias, operador, conDirecto);
    const devuelta = await conLaDevolucionDeVenta(this.dependencias.devolucionesDeVenta, operador, corregida);
    const rebajada = await conLaRebaja(this.dependencias.ventasPorRebajar, devuelta);
    return conLaAnulacionDeVenta(this.dependencias, operador, rebajada);
  }

  /** La excepción del dueño: se autoriza a sí mismo ciertas devoluciones. */
  private async seAutorizaElDueno(
    operador: Operador,
    { autorizadorId, solicitud }: { autorizadorId: string; solicitud: SolicitudDeAutorizacion },
  ): Promise<boolean> {
    if (autorizadorId !== operador.usuarioId) return false;
    const fecha = solicitud.devolucion?.fecha;
    return this.dueno.puedeAutorizarse(operador, { accion: solicitud.accion, fecha });
  }

  private async conVetados(contexto: Contexto, vetables: string[]): Promise<Contexto> {
    if (!vetables.length) return contexto;
    const vetados = await this.autorizantes.vetadosQueRigen(contexto, vetables);
    return { ...contexto, regla: { ...contexto.regla, vetados } };
  }

  /** @returns si la autorización es una autoaprobación. */
  private async comprobar(pedido: Pedido, autorizadorId: string): Promise<boolean> {
    const { contexto, accion } = pedido;
    await this.autorizantes.exigirQuePuedaAutorizar(contexto, autorizadorId);
    const autoaprobada = autorizadorId === contexto.operador.usuarioId;
    if (autoaprobada) await this.exigirAutoaprobacion(contexto, accion);
    return autoaprobada;
  }

  /** Habiendo otra persona, el rechazo dice su nombre a quien puede cobrar. */
  private async exigirAutoaprobacion(contexto: Contexto, accion: AccionSolicitable): Promise<void> {
    try {
      await this.autorizantes.exigirQueSePuedaAutoaprobar(contexto);
    } catch (error) {
      throw await this.quien.conNombres(error, contexto, accion);
    }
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
    return this.dependencias.guardia.ejecutar(operador, this.requisito, () =>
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
