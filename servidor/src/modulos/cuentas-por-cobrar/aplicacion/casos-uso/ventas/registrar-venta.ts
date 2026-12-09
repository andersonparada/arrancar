import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import type { SolicitudDeVenta, VentaDto } from '../../dto/venta.dto.js';
import { ClaveDeIdempotenciaReutilizada, ClaveYaGuardada } from '../../errores-de-ventas.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { armarVentaParaGuardar } from './armar-venta-para-guardar.js';
import { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import { claveDeCorrelativo } from '../numeraciones/presentar-numeraciones.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { ElegirNumeracion } from './elegir-numeracion.js';
import { hashDelContenido } from './hashes-de-venta.js';
import { PrepararVenta } from './preparar-venta.js';
import { auditarLoExcepcional, eventoDeVentaRegistrada, type VentaGuardada } from './rastro-de-venta.js';
import { ResolutorDeCobroDirecto } from './resolutor-de-cobro-directo.js';
import { ResolutorDeDescuento } from './resolutor-de-descuento.js';
import { ResolutorDeFecha } from './resolutor-de-fecha.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

export const PERMISO_VENDER_CONTROL = 'cuentas-por-cobrar.ventas.vender-control';
export const PERMISO_VENDER_SIN_TURNO = 'cuentas-por-cobrar.ventas.vender-sin-turno';

export class RegistrarVenta {
  private readonly preparador: PrepararVenta;
  private readonly numeraciones: ElegirNumeracion;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.preparador = new PrepararVenta(dependencias, {
      descuentos: new ResolutorDeDescuento(autorizaciones),
      fechas: new ResolutorDeFecha(dependencias, autorizaciones),
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
    });
    this.numeraciones = new ElegirNumeracion(dependencias.numeraciones);
  }

  /**
   * Registra una venta de contado de control, sin descarga de existencias (servicios y bienes sin existencia), con
   * turno o en la caja directa. El servidor pone los precios, el número y las fechas. Un reintento con la misma clave
   * y el mismo contenido responde la venta ya creada (§4.7).
   * @throws RecursoNoEncontrado si la caja, la forma o el cliente no existen o el operador no los ve.
   * @throws AccesoDenegado si falta un permiso de los que pide la caja o la fecha.
   * @throws ClaveDeIdempotenciaReutilizada si la clave ya se usó con otro contenido.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeVenta): Promise<VentaDto> {
    const asignaciones = await this.asignacionesDe(operador);
    try {
      return await this.registrar({ operador, solicitud, asignaciones });
    } catch (error) {
      if (!(error instanceof ClaveYaGuardada)) throw error;
      return this.responderElReintento(operador, solicitud);
    }
  }

  /**
   * Los permisos se leen antes de abrir la transacción: `PermisosDeUsuario` usa su propia conexión del grupo, y con
   * muchas ventas a la vez, cada una con su transacción abierta pidiendo otra conexión, el grupo se agotaría.
   */
  private asignacionesDe(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  private registrar(datos: Pick<EntradaDeVenta, 'operador' | 'solicitud' | 'asignaciones'>): Promise<VentaDto> {
    const { operador } = datos;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const entrada = await this.autorizar(datos);
      const hash = hashDelContenido(datos.solicitud);
      const previa = await this.ventaPrevia(entrada, hash);
      if (previa) return previa;
      const preparada = await this.preparador.preparar(entrada);
      const ventaId = await this.guardar({ entrada, preparada, hash });
      await this.dejarRastro({ ventaId, empresaId: operador.empresaId, preparada });
      return this.dependencias.consultas.obtener(ventaId);
    });
  }

  /** Primero se autoriza (sesión, permisos y caja); solo después se busca la clave (§4.7). */
  private async autorizar({
    operador,
    solicitud,
    asignaciones,
  }: Pick<EntradaDeVenta, 'operador' | 'solicitud' | 'asignaciones'>): Promise<EntradaDeVenta> {
    const caja = await this.cajaParaVender(solicitud.cajaId);
    if (!tienePermiso(asignaciones, PERMISO_VENDER_CONTROL)) {
      throw new AccesoDenegado('Vender con una forma de control exige un permiso especial.');
    }
    if (caja.esDirecta && !tienePermiso(asignaciones, PERMISO_VENDER_SIN_TURNO)) {
      throw new AccesoDenegado('Vender en la caja directa, sin turno, exige un permiso especial.');
    }
    if (!caja.activa) throw new CajaInactiva();
    return { operador, solicitud, caja, asignaciones };
  }

  /**
   * La caja se bloquea para compartir, para que nadie la inactive a mitad de la venta. La directa no se bloquea: es de
   * sistema, no se puede inactivar ni borrar, y su política de lectura no permite bloquearla a quien no la tiene asignada.
   */
  private async cajaParaVender(cajaId: string): Promise<Caja> {
    const id = Identificador.desde<'Caja'>(cajaId);
    const caja = await this.dependencias.cajas.buscar(id);
    if (!caja) throw new RecursoNoEncontrado('La caja');
    if (caja.esDirecta) return caja;
    const bloqueada = await this.dependencias.cajas.bloquear(id, 'compartir');
    if (!bloqueada) throw new RecursoNoEncontrado('La caja');
    return bloqueada;
  }

  /** La venta que ya creó esta misma clave, si el contenido es el mismo; con otro contenido, un error. */
  private async ventaPrevia(
    { operador, solicitud }: Pick<EntradaDeVenta, 'operador' | 'solicitud'>,
    hash: string,
  ): Promise<VentaDto | null> {
    const existente = await this.dependencias.ventas.buscarPorClave({
      cajaId: solicitud.cajaId,
      vendidaPor: operador.usuarioId,
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
    });
    if (!existente) return null;
    if (existente.hashDelContenido !== hash) throw new ClaveDeIdempotenciaReutilizada();
    return this.dependencias.consultas.obtener(existente.id);
  }

  /** El número se pide lo más tarde posible, justo antes de guardar, para que la espera dure poco (§25.4). */
  private async guardar(datos: { entrada: EntradaDeVenta; preparada: VentaPreparada; hash: string }): Promise<string> {
    const { entrada, preparada, hash } = datos;
    const elegida = await this.numeraciones.para({
      formaId: preparada.forma.id.valor,
      cajaId: entrada.solicitud.cajaId,
    });
    const asignado = await this.dependencias.correlativos.siguiente(
      claveDeCorrelativo(elegida.id),
      preparada.fecha.fecha,
    );
    const venta = armarVentaParaGuardar({
      entrada,
      preparada,
      numeracion: { ...elegida, asignado },
      hashDelContenido: hash,
      vendidaEn: this.dependencias.ahora(),
    });
    if (!(await this.dependencias.ventas.agregar(venta))) throw new ClaveYaGuardada();
    return venta.id;
  }

  /** Deja en la auditoría lo que se salió de lo normal y avisa a los demás módulos, dentro de la misma transacción. */
  private async dejarRastro(guardada: VentaGuardada): Promise<void> {
    await auditarLoExcepcional(this.dependencias.auditoria, guardada);
    await this.dependencias.publicadorDeEventos.publicar([eventoDeVentaRegistrada(guardada)]);
  }

  /** Otra transacción guardó la misma clave a la vez: esta se deshizo y ahora responde con la que ganó. */
  private responderElReintento(operador: Operador, solicitud: SolicitudDeVenta): Promise<VentaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const previa = await this.ventaPrevia({ operador, solicitud }, hashDelContenido(solicitud));
      if (!previa) throw new ClaveDeIdempotenciaReutilizada();
      return previa;
    });
  }
}
