import { randomUUID } from 'node:crypto';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { VentaParaGuardar } from '../../puertos/puertos-de-ventas.js';
import { SinExistencia } from '../../../dominio/errores-de-descarga.js';
import type { SolicitudDeVenta, VentaDto } from '../../dto/venta.dto.js';
import { ClaveDeIdempotenciaReutilizada, ClaveYaGuardada } from '../../errores-de-ventas.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { armarVentaParaGuardar } from '../../apoyo/ventas/armar-venta-para-guardar.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { cajaParaVender, PERMISO_VENDER_SIN_TURNO } from '../../apoyo/ventas/caja-de-la-venta.js';
import { pagosDelEvento } from '../../apoyo/ventas/pagos-de-los-eventos.js';
import { CarteraAlVender, type VentaEnCartera } from '../../apoyo/ventas/cartera-al-vender.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import { ResolutorDeCondicion } from '../../apoyo/ventas/condiciones-de-la-venta.js';
import { CreditoDeVenta } from '../../apoyo/ventas/credito-de-venta.js';
import { DescargaDeVenta } from '../../apoyo/ventas/descarga-de-venta.js';
import { claveDeCorrelativo } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import type { DependenciasDeVentas } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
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

interface VentaPorGuardar {
  entrada: EntradaDeVenta;
  preparada: VentaPreparada;
  hash: string;
}

interface VentaEnEspera {
  venta: VentaParaGuardar;
  cartera: VentaEnCartera;
}

export class RegistrarVenta extends CasoDeUsoConFuncion<SolicitudDeVenta, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = segunLaOperacion(
    'La venta decide por sí misma qué exige de caja y de crédito según las funciones encendidas (§24.3)',
  );

  private readonly preparador: PrepararVenta;
  private readonly numeraciones: ElegirNumeracion;
  private readonly descargas: DescargaDeVenta;
  private readonly carteras: CarteraAlVender;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    super(dependencias.guardia);
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.preparador = new PrepararVenta(dependencias, {
      descuentos: new ResolutorDeDescuento(autorizaciones),
      fechas: new ResolutorDeFecha(dependencias, autorizaciones),
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
      condiciones: new ResolutorDeCondicion(dependencias, new CreditoDeVenta(dependencias, autorizaciones)),
    });
    this.carteras = new CarteraAlVender(dependencias);
    this.numeraciones = new ElegirNumeracion(dependencias.numeraciones);
    this.descargas = new DescargaDeVenta(dependencias, autorizaciones);
  }

  /**
   * Registra una venta de control (de contado, al crédito, mixta o un pedido), con turno o en la caja directa, y
   * descarga de Inventarios lo entregado que lleva existencia; lo fiado queda como cargo del cliente y lo pagado de un
   * pedido como anticipo. El servidor pone los precios, el número y las fechas. Un reintento con la misma clave y el mismo
   * contenido responde la venta ya creada (§4.7).
   * @throws RecursoNoEncontrado si la caja, la forma o el cliente no existen o el operador no los ve.
   * @throws SuperaccesoNoVende si quien vende es soporte.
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
  protected override async antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    exigirQuienVende(operador);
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
    await this.exigirModulos(operador, preparada);
    const guardada = await this.guardar({ entrada, preparada, hash });
    await this.dejarRastro({ ventaId: guardada.venta.id, empresaId: operador.empresaId, preparada }, guardada);
    return { ...(await this.responder(guardada.venta.id)), avisos: preparada.avisos };
  }

  /** La venta como quedó, con sus recibos de pago si dejó alguno en la cartera. */
  private async responder(ventaId: string): Promise<VentaDto> {
    const venta = await this.dependencias.consultas.obtener(ventaId);
    if (venta.condicion === 'contado' && venta.entrega === 'entregada') return venta;
    return { ...venta, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId) };
  }

  /** Primero se autoriza (sesión, permisos y caja); solo después se busca la clave (§4.7). */
  private async autorizar({
    operador,
    solicitud,
    asignaciones,
  }: Pick<EntradaDeVenta, 'operador' | 'solicitud' | 'asignaciones'>): Promise<EntradaDeVenta> {
    const caja = await cajaParaVender(this.dependencias.cajas, solicitud.cajaId);
    if (!tienePermiso(asignaciones, PERMISO_VENDER_CONTROL)) {
      throw new AccesoDenegado('Vender con una forma de control exige un permiso especial.');
    }
    if (caja.esDirecta && !tienePermiso(asignaciones, PERMISO_VENDER_SIN_TURNO)) {
      throw new AccesoDenegado('Vender en la caja directa, sin turno, exige un permiso especial.');
    }
    return { operador, solicitud, caja, asignaciones };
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
    return this.responder(existente.id);
  }

  /**
   * Primero las órdenes a Inventarios y después el número, lo más tarde posible, para que la espera dure poco (§25.4).
   */
  private async guardar(datos: VentaPorGuardar): Promise<VentaEnEspera> {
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
    const cartera = await this.carteras.registrar(entrada.operador, { venta, preparada });
    return { venta, cartera };
  }

  private descargar({ operador, solicitud }: EntradaDeVenta, preparada: VentaPreparada, ventaId: string) {
    return this.descargas.descargar({
      operador,
      origenId: ventaId,
      caja: preparada.caja,
      fecha: preparada.fecha.fecha,
      // Un pedido no descarga hasta entregarse (§4.5).
      lineas: preparada.entrega === 'entregada' ? preparada.calculo.lineas : [],
      sinExistencia: preparada.sinExistencia,
      vencidos: {
        politica: preparada.loteVencido,
        autorizacionId: solicitud.autorizacionDeLoteVencidoId,
        motivo: solicitud.motivoDeLoteVencido,
        motivoTexto: solicitud.motivoDeLoteVencidoTexto,
        referencia: solicitud.claveDeIdempotencia,
        clienteId: preparada.cliente.id,
        vendidoPor: operador.usuarioId,
      },
    });
  }

  /** Con mercadería, aunque todavía no salga, el módulo Inventarios no se desactiva a la vez. */
  private async exigirModulos(operador: Operador, preparada: VentaPreparada): Promise<void> {
    if (lineasConDescarga(preparada.calculo.lineas).length === 0) return;
    await this.dependencias.modulos.exigirActivos(operador);
  }

  private async numerar({ forma, fecha }: VentaPreparada, cajaId: string) {
    const elegida = await this.numeraciones.para({ formaId: forma.id.valor, cajaId });
    const asignado = await this.dependencias.correlativos.siguiente(claveDeCorrelativo(elegida.id), fecha.fecha);
    return { ...elegida, asignado };
  }

  /** Deja en la auditoría lo que se salió de lo normal y avisa a los demás módulos, dentro de la misma transacción. */
  private async dejarRastro(guardada: VentaGuardada, { venta, cartera }: VentaEnEspera): Promise<void> {
    const { auditoria, paraVender, publicadorDeEventos } = this.dependencias;
    await auditarLoExcepcional(auditoria, guardada);
    const pagos = await pagosDelEvento(paraVender, {
      pagos: venta.pagos.map(({ id, medioId, monto }) => ({ id, medioId, montoCentavos: aCentavos(monto) })),
      recibos: cartera.recibos,
      esDirecta: venta.claseDeCaja === 'directa',
    });
    await publicadorDeEventos.publicar([
      eventoDeVentaRegistrada(guardada, {
        clase: 'control',
        fiscal: { regimenIva: venta.regimenIva, regimenIsr: venta.regimenIsr },
        cargoId: cartera.cargoId,
        pagos,
      }),
    ]);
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
