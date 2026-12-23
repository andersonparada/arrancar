import { randomUUID } from 'node:crypto';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import { SinExistencia } from '../../../dominio/errores-de-descarga.js';
import type { SolicitudDeVenta, VentaDto } from '../../dto/venta.dto.js';
import { ClaveDeIdempotenciaReutilizada, ClaveYaGuardada } from '../../errores-de-ventas.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { armarVentaParaGuardar } from '../../apoyo/ventas/armar-venta-para-guardar.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { DescargaDeVenta } from '../../apoyo/ventas/descarga-de-venta.js';
import { claveDeCorrelativo } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import type { DependenciasDeVentas } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { ElegirNumeracion } from '../../apoyo/ventas/elegir-numeracion.js';
import { hashDelContenido } from '../../apoyo/ventas/hashes-de-venta.js';
import { PrepararVenta } from '../../apoyo/ventas/preparar-venta.js';
import {
  auditarLoExcepcional,
  auditarVencidos,
  eventoDeVentaRegistrada,
  type VentaGuardada,
} from '../../apoyo/ventas/rastro-de-venta.js';
import { ResolutorDeCobroDirecto } from '../../apoyo/ventas/resolutor-de-cobro-directo.js';
import { ResolutorDeDescuento } from '../../apoyo/ventas/resolutor-de-descuento.js';
import { ResolutorDeFecha } from '../../apoyo/ventas/resolutor-de-fecha.js';
import type { EntradaDeVenta, VentaPreparada } from '../../apoyo/ventas/venta-preparada.js';

export const PERMISO_VENDER_CONTROL = 'cuentas-por-cobrar.ventas.vender-control';
export const PERMISO_VENDER_SIN_TURNO = 'cuentas-por-cobrar.ventas.vender-sin-turno';

export class RegistrarVenta extends CasoDeUsoConFuncion<SolicitudDeVenta, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = segunLaOperacion(
    'La venta decide por sí misma qué exige de caja y de crédito según las funciones encendidas (§24.3)',
  );

  private readonly preparador: PrepararVenta;
  private readonly numeraciones: ElegirNumeracion;
  private readonly descargas: DescargaDeVenta;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    super(dependencias.guardia);
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.preparador = new PrepararVenta(dependencias, {
      descuentos: new ResolutorDeDescuento(autorizaciones),
      fechas: new ResolutorDeFecha(dependencias, autorizaciones),
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
    });
    this.numeraciones = new ElegirNumeracion(dependencias.numeraciones);
    this.descargas = new DescargaDeVenta(dependencias, autorizaciones);
  }

  /**
   * Registra una venta de contado de control, con turno o en la caja directa, y descarga de Inventarios lo que lleva
   * existencia. El servidor pone los precios, el número y las fechas. Un reintento con la misma clave y el mismo
   * contenido responde la venta ya creada (§4.7).
   * @throws RecursoNoEncontrado si la caja, la forma o el cliente no existen o el operador no los ve.
   * @throws AccesoDenegado si falta un permiso de los que pide la caja o la fecha.
   * @throws ClaveDeIdempotenciaReutilizada si la clave ya se usó con otro contenido.
   */
  override async ejecutar(operador: Operador, solicitud: SolicitudDeVenta): Promise<VentaDto> {
    try {
      return await super.ejecutar(operador, solicitud);
    } catch (error) {
      if (error instanceof ClaveYaGuardada) return this.responderElReintento(operador, solicitud);
      // Con «bloquear», el reintento a la vez de la última unidad se queda sin existencia: quien ganó ya la vendió.
      if (error instanceof SinExistencia) return this.responderElReintento(operador, solicitud, error);
      throw error;
    }
  }

  /**
   * Los permisos se leen antes de abrir la transacción: `PermisosDeUsuario` usa su propia conexión del grupo, y con
   * muchas ventas a la vez, cada una con su transacción abierta pidiendo otra conexión, el grupo se agotaría.
   */
  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeVenta,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const datos = { operador, solicitud, asignaciones };
    const entrada = await this.autorizar(datos);
    const hash = hashDelContenido(solicitud);
    const previa = await this.ventaPrevia(entrada, hash);
    if (previa) return previa;
    const preparada = await this.preparador.preparar(entrada);
    const ventaId = await this.guardar({ entrada, preparada, hash });
    await this.dejarRastro({ ventaId, empresaId: operador.empresaId, preparada });
    return this.dependencias.consultas.obtener(ventaId);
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

  /**
   * Primero las órdenes a Inventarios y después el número, lo más tarde posible, para que la espera dure poco (§25.4).
   */
  private async guardar(datos: { entrada: EntradaDeVenta; preparada: VentaPreparada; hash: string }): Promise<string> {
    const { entrada, preparada, hash } = datos;
    const ventaId = randomUUID();
    const descarga = await this.descargar(entrada, preparada, ventaId);
    const venta = armarVentaParaGuardar({
      entrada,
      preparada,
      numeracion: await this.numerar(preparada, entrada.solicitud.cajaId),
      hashDelContenido: hash,
      vendidaEn: this.dependencias.ahora(),
      ventaId,
      descarga,
    });
    if (!(await this.dependencias.ventas.agregar(venta))) throw new ClaveYaGuardada();
    await auditarVencidos(this.dependencias.auditoria, venta.id, descarga.vencidos);
    return venta.id;
  }

  private descargar({ operador, solicitud }: EntradaDeVenta, preparada: VentaPreparada, ventaId: string) {
    return this.descargas.descargar({
      operador,
      origenId: ventaId,
      caja: preparada.caja,
      fecha: preparada.fecha.fecha,
      lineas: preparada.calculo.lineas,
      sinExistencia: preparada.sinExistencia,
      vencidos: {
        politica: preparada.loteVencido,
        autorizacionId: solicitud.autorizacionDeLoteVencidoId,
        motivo: solicitud.motivoDeLoteVencido,
        referencia: solicitud.claveDeIdempotencia,
      },
    });
  }

  private async numerar({ forma, fecha }: VentaPreparada, cajaId: string) {
    const elegida = await this.numeraciones.para({ formaId: forma.id.valor, cajaId });
    const asignado = await this.dependencias.correlativos.siguiente(claveDeCorrelativo(elegida.id), fecha.fecha);
    return { ...elegida, asignado };
  }

  /** Deja en la auditoría lo que se salió de lo normal y avisa a los demás módulos, dentro de la misma transacción. */
  private async dejarRastro(guardada: VentaGuardada): Promise<void> {
    await auditarLoExcepcional(this.dependencias.auditoria, guardada);
    await this.dependencias.publicadorDeEventos.publicar([eventoDeVentaRegistrada(guardada)]);
  }

  /** Otra transacción guardó la misma clave a la vez: esta se deshizo y ahora responde con la que ganó. */
  private responderElReintento(operador: Operador, solicitud: SolicitudDeVenta, causa?: Error): Promise<VentaDto> {
    return this.dependencias.guardia.ejecutar(operador, this.requisito, async () => {
      const previa = await this.ventaPrevia({ operador, solicitud }, hashDelContenido(solicitud));
      if (!previa) throw causa ?? new ClaveDeIdempotenciaReutilizada();
      return previa;
    });
  }
}
