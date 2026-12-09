import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PERMISO_DE_TIPO } from '../../../dominio/reglas-de-movimientos.js';
import type { MovimientoDeCajaDto, SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import { ArmadorDeMovimientos } from '../../apoyo/movimientos/armador-de-movimientos.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export class RegistrarMovimiento extends CasoDeUsoConFuncion<SolicitudDeMovimiento, MovimientoDeCajaDto> {
  readonly requisito = requiere('caja');

  private readonly armador: ArmadorDeMovimientos;

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
    this.armador = new ArmadorDeMovimientos(dependencias);
  }

  /**
   * Registra un ingreso, gasto, compra de inventario, retiro, depósito o traslado en un turno abierto, con el permiso de
   * su tipo. El retiro, y el gasto o la compra sobre el tope, exigen la autorización de otra persona; sobre el tope
   * también la foto del comprobante. Con la misma clave de idempotencia no se registra dos veces (doble toque).
   * @throws FuncionNoDisponible si la empresa no tiene encendida la caja.
   * @throws AccesoDenegado si falta el permiso del tipo. @throws RecursoNoEncontrado si el turno no existe o no se ve.
   * @throws TurnoNoAbierto, MovimientoInvalido, ConceptoNoCorresponde, MedioNoPermitidoEnCaja.
   * @throws MovimientoSinComprobante, AutorizacionRequerida, AutorizacionInvalida.
   * @throws RequiereInventarios si es una compra y la empresa no controla existencias.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoDeCajaDto> {
    const { permisosDeUsuario, movimientos, consultas } = this.dependencias;
    await exigirPermiso(permisosDeUsuario, operador, PERMISO_DE_TIPO[solicitud.tipo]);
    const repetido = solicitud.claveDeIdempotencia && (await movimientos.idDeLaClave(solicitud.claveDeIdempotencia));
    if (repetido) return consultas.obtener(repetido);
    const movimiento = await this.armador.armar(operador, solicitud);
    await movimientos.agregar(movimiento);
    return consultas.obtener(movimiento.id.valor);
  }
}
