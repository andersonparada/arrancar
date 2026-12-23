import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PERMISO_DE_TIPO } from '../../../dominio/reglas-de-movimientos.js';
import type { MovimientoDeCajaDto, SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import { ArmadorDeMovimientos } from '../../apoyo/movimientos/armador-de-movimientos.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { hashDelContenidoDelMovimiento } from '../../apoyo/movimientos/hash-de-operaciones-de-caja.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export class RegistrarMovimiento extends CasoDeUsoConFuncion<SolicitudDeMovimiento, MovimientoDeCajaDto> {
  readonly requisito = requiere('caja');

  private readonly armador: ArmadorDeMovimientos;

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
    this.armador = new ArmadorDeMovimientos(dependencias);
  }

  /** Otra petición guardó la misma clave a la vez: esta se deshizo entera y responde con la que ganó. */
  override async ejecutar(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoDeCajaDto> {
    try {
      return await super.ejecutar(operador, solicitud);
    } catch (error) {
      if (!(error instanceof ClaveDeMovimientoYaGuardada)) throw error;
      return this.dependencias.guardia.ejecutar(operador, this.requisito, () => this.correr(operador, solicitud));
    }
  }

  /**
   * Registra un ingreso, gasto, compra de inventario, retiro, depósito o traslado en un turno abierto, con el permiso de
   * su tipo. El retiro, y el gasto o la compra sobre el tope, exigen la autorización de otra persona; sobre el tope
   * también la foto del comprobante. Con la misma clave de idempotencia no se registra dos veces (doble toque);
   * si el contenido o la persona cambian, se rechaza.
   * @throws FuncionNoDisponible si la empresa no tiene encendida la caja.
   * @throws AccesoDenegado si falta el permiso del tipo. @throws RecursoNoEncontrado si el turno no existe o no se ve.
   * @throws TurnoNoAbierto, MovimientoInvalido, ConceptoNoCorresponde, MedioNoPermitidoEnCaja.
   * @throws MovimientoSinComprobante, AutorizacionRequerida, AutorizacionInvalida.
   * @throws ClaveDeIdempotenciaReutilizada si la clave ya se usó con otro contenido o por otra persona.
   * @throws RequiereInventarios si es una compra y la empresa no controla existencias.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoDeCajaDto> {
    const { permisosDeUsuario, movimientos, consultas } = this.dependencias;
    await exigirPermiso(permisosDeUsuario, operador, PERMISO_DE_TIPO[solicitud.tipo]);
    const repetido = await this.repetido(operador, solicitud);
    if (repetido) return consultas.obtener(repetido);
    const movimiento = await this.armador.armar(operador, solicitud);
    if (!solicitud.claveDeIdempotencia) await movimientos.agregar(movimiento);
    else if (!(await movimientos.agregarSiLaClaveEsNueva(movimiento))) throw new ClaveDeMovimientoYaGuardada();
    return consultas.obtener(movimiento.id.valor);
  }

  private async repetido(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<string | null> {
    const clave = solicitud.claveDeIdempotencia;
    const previo = clave ? await this.dependencias.movimientos.previoDeLaClave(clave) : null;
    if (!previo) return null;
    const otroContenido =
      previo.hashDelContenido !== null && previo.hashDelContenido !== hashDelContenidoDelMovimiento(solicitud);
    const deOtraPersona = previo.creadoPor !== null && previo.creadoPor !== operador.usuarioId;
    if (otroContenido || deOtraPersona) {
      throw new ClaveDeIdempotenciaReutilizada('Esa clave ya se usó para otro movimiento: registre uno nuevo.');
    }
    return previo.id;
  }
}

/** Señal interna: otra transacción guardó la misma clave mientras esta trabajaba. */
class ClaveDeMovimientoYaGuardada extends Error {}
