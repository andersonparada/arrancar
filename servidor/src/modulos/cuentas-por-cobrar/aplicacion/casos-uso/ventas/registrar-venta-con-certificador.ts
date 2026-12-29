import { createHash, randomUUID } from 'node:crypto';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import { CreditoNoDisponible } from '../../../dominio/errores-de-credito.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { cajaParaVender, PERMISO_VENDER_SIN_TURNO } from '../../apoyo/ventas/caja-de-la-venta.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import {
  GuardarVentaConCertificador,
  type DependenciasDeGuardado,
} from '../../apoyo/ventas/certificador/guardar-venta-con-certificador.js';
import { ResolutorDeCondicion } from '../../apoyo/ventas/condiciones-de-la-venta.js';
import { CreditoDeVenta } from '../../apoyo/ventas/credito-de-venta.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import { hashDelContenido } from '../../apoyo/ventas/hashes-de-venta.js';
import { PrepararVenta } from '../../apoyo/ventas/preparar-venta.js';
import { ResolutorDeCobroDirecto } from '../../apoyo/ventas/resolutor-de-cobro-directo.js';
import { ResolutorDeDescuento } from '../../apoyo/ventas/resolutor-de-descuento.js';
import { ResolutorDeFecha } from '../../apoyo/ventas/resolutor-de-fecha.js';
import type { EntradaDeVenta, VentaPreparada } from '../../apoyo/ventas/venta-preparada.js';
import { claveConOtraVenta } from '../../apoyo/ventas/venta-ya-guardada.js';
import type { SolicitudDeVentaConCertificador } from '../../dto/venta-con-certificador.dto.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { ClaveDeIdempotenciaReutilizada, ClaveYaGuardada } from '../../errores-de-ventas.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';

export type DependenciasDeVentaConCertificador = DependenciasDeGuardado & {
  modulosDeCertificacion: ModulosDeLaCertificacion;
};

/** El contenido de una venta más el nombre de la factura, para reconocer un reintento (§4.7). */
const huellaDe = (solicitud: SolicitudDeVentaConCertificador): string =>
  createHash('sha256')
    .update(JSON.stringify([hashDelContenido(solicitud), solicitud.nombreDelConsumidorFinal?.trim() || null]))
    .digest('hex');

export class RegistrarVentaConCertificador extends CasoDeUsoConFuncion<
  SolicitudDeVentaConCertificador,
  VentaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = segunLaOperacion(
    'La venta con certificador decide qué exige de caja, cartera y crédito (§24.3)',
  );

  private readonly preparador: PrepararVenta;
  private readonly guardado: GuardarVentaConCertificador;

  constructor(private readonly dependencias: DependenciasDeVentaConCertificador) {
    super(dependencias.guardia);
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.preparador = new PrepararVenta(dependencias, {
      descuentos: new ResolutorDeDescuento(autorizaciones),
      fechas: new ResolutorDeFecha(dependencias, autorizaciones),
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
      condiciones: new ResolutorDeCondicion(dependencias, new CreditoDeVenta(dependencias, autorizaciones)),
      sinMotivoDeControl: true,
    });
    this.guardado = new GuardarVentaConCertificador(dependencias, autorizaciones);
  }

  /**
   * Vende (o toma un pedido) con el certificador de la empresa: la venta queda pendiente de certificar, sin cargo ni
   * recibo, y su factura se pide en la misma transacción. Lo que no se pueda facturar no se vende.
   * @throws RecursoNoEncontrado sin Factura electrónica o Libro de ventas; SuperaccesoNoVende, AccesoDenegado,
   *   las de la factura y las de una venta.
   */
  override async ejecutar(operador: Operador, solicitud: SolicitudDeVentaConCertificador): Promise<VentaDto> {
    try {
      return await super.ejecutar(operador, solicitud);
    } catch (error) {
      // Dos envíos a la vez: el segundo choca con la existencia, el crédito o la clave; si la venta ya está, responde.
      const previa = await this.responderElReintento(operador, solicitud).catch((fallo: unknown) => {
        if (fallo instanceof ClaveDeIdempotenciaReutilizada) throw fallo;
        return null;
      });
      if (previa) return previa;
      throw error instanceof ClaveYaGuardada ? new ClaveDeIdempotenciaReutilizada() : error;
    }
  }

  protected override async antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    exigirQuienVende(operador);
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeVentaConCertificador,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const entrada = await this.autorizar(operador, solicitud, asignaciones);
    const huella = huellaDe(solicitud);
    const previa = await this.ventaPrevia(operador, solicitud, huella);
    if (previa) return previa;
    await this.dependencias.modulosDeCertificacion.exigirActivos(operador);
    const preparada = await this.preparador.preparar(entrada);
    await this.exigirLoNecesario(operador, preparada);
    const ventaId = randomUUID();
    const deLaDescarga = await this.guardado.guardar({
      ...{ entrada, preparada, ventaId, hashDelContenido: huella },
      nombreDelConsumidorFinal: solicitud.nombreDelConsumidorFinal,
    });
    const avisos = [...deLaDescarga, ...(await this.avisos(operador, preparada))];
    return { ...(await this.responder(ventaId)), avisos };
  }

  private async avisos(operador: Operador, { avisos, fecha, entrega }: VentaPreparada): Promise<string[]> {
    if (entrega === 'pendiente') return avisos;
    return [...avisos, ...(await this.dependencias.certificacion.avisosDeLaFecha(operador, fecha.fecha))];
  }

  private async autorizar(
    operador: Operador,
    solicitud: SolicitudDeVentaConCertificador,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<EntradaDeVenta> {
    const caja = await cajaParaVender(this.dependencias.cajas, solicitud.cajaId);
    if (caja.esDirecta && !tienePermiso(asignaciones, PERMISO_VENDER_SIN_TURNO)) {
      throw new AccesoDenegado('Vender en la caja directa, sin turno, exige un permiso especial.');
    }
    return { operador, solicitud, caja, asignaciones };
  }

  /** Con mercadería se usa Inventarios; con cliente, la factura irá a su cuenta y exige la cartera. */
  private async exigirLoNecesario(operador: Operador, preparada: VentaPreparada): Promise<void> {
    if (preparada.cliente.id && !(await this.dependencias.paraVender.funciones())?.cartera) {
      throw new CreditoNoDisponible('La cartera está apagada para esta empresa: venda a consumidor final.');
    }
    if (lineasConDescarga(preparada.calculo.lineas).length > 0) {
      await this.dependencias.modulos.exigirActivos(operador);
    }
  }

  private async ventaPrevia(
    operador: Operador,
    solicitud: SolicitudDeVentaConCertificador,
    huella: string,
  ): Promise<VentaDto | null> {
    const existente = await this.dependencias.ventas.buscarPorClave({
      cajaId: solicitud.cajaId,
      vendidaPor: operador.usuarioId,
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
    });
    if (!existente) return null;
    if (existente.hashDelContenido !== huella) return claveConOtraVenta(this.dependencias.consultas, existente.id);
    return this.responder(existente.id);
  }

  private responderElReintento(
    operador: Operador,
    solicitud: SolicitudDeVentaConCertificador,
  ): Promise<VentaDto | null> {
    return this.dependencias.guardia.ejecutar(operador, this.requisito, () =>
      this.ventaPrevia(operador, solicitud, huellaDe(solicitud)),
    );
  }

  private async responder(ventaId: string): Promise<VentaDto> {
    const venta = await this.dependencias.consultas.obtener(ventaId);
    return { ...venta, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId) };
  }
}
