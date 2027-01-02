import { randomUUID } from 'node:crypto';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeVentaConFactura, VentaLigadaSinAcceso } from '../../dto/venta-con-factura.dto.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { ClaveDeIdempotenciaReutilizada, ClaveYaGuardada, FacturaYaRegistrada } from '../../errores-de-ventas.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { cajaParaVender, PERMISO_VENDER_SIN_TURNO } from '../../apoyo/ventas/caja-de-la-venta.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import { ResolutorDeCondicion } from '../../apoyo/ventas/condiciones-de-la-venta.js';
import type { DependenciasDeVentasConFactura } from '../../apoyo/ventas/con-factura/dependencias-de-ventas-con-factura.js';
import { GuardarVentaConFactura } from '../../apoyo/ventas/con-factura/guardar-venta-con-factura.js';
import { LigaDesdeLaVenta } from '../../apoyo/ventas/con-factura/liga-desde-la-venta.js';
import {
  PrepararVentaConFactura,
  type PreparacionConFactura,
} from '../../apoyo/ventas/con-factura/preparar-venta-con-factura.js';
import { comoSolicitudDeVenta, hashDeVentaConFactura } from '../../apoyo/ventas/con-factura/solicitud-como-venta.js';
import { CreditoDeVenta } from '../../apoyo/ventas/credito-de-venta.js';
import { claveConOtraVenta } from '../../apoyo/ventas/venta-ya-guardada.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import { ResolutorDeCobroDirecto } from '../../apoyo/ventas/resolutor-de-cobro-directo.js';
import type { EntradaDeVenta } from '../../apoyo/ventas/venta-preparada.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import { tienePermiso } from '../../tiene-permiso.js';

export const PERMISO_TRANSCRIBIR = 'cuentas-por-cobrar.dte.transcribir';

type Registrada = VentaDto | VentaLigadaSinAcceso;

/** Las dos formas de registrar la factura de una venta ya anotada, según los permisos. */
const ventanasDe = (asignaciones: AsignacionesDelUsuario) => ({
  suFactura:
    tienePermiso(asignaciones, 'cuentas-por-cobrar.regularizaciones.crear') &&
    tienePermiso(asignaciones, 'cuentas-por-cobrar.ventas.ver'),
  libro: tienePermiso(asignaciones, 'libro-de-ventas.documentos.crear'),
});

export class RegistrarVentaConFactura extends CasoDeUsoConFuncion<
  SolicitudDeVentaConFactura,
  Registrada,
  AsignacionesDelUsuario
> {
  readonly requisito = segunLaOperacion('La venta con factura decide qué exige de caja, cartera y crédito (§24.3)');

  private readonly preparador: PrepararVentaConFactura;
  private readonly guardado: GuardarVentaConFactura;
  private readonly liga: LigaDesdeLaVenta;

  constructor(private readonly dependencias: DependenciasDeVentasConFactura) {
    super(dependencias.guardia);
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.preparador = new PrepararVentaConFactura(dependencias, {
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
      condiciones: new ResolutorDeCondicion(dependencias, new CreditoDeVenta(dependencias, autorizaciones)),
    });
    this.guardado = new GuardarVentaConFactura(dependencias, autorizaciones);
    this.liga = new LigaDesdeLaVenta(dependencias);
  }

  /**
   * Registra la venta de una factura hecha en otro sistema: baja la existencia, la anota en el Libro de ventas con su
   * cargo y deja el recibo de lo pagado, todo en una sola transacción. Si la factura es de ventas ya anotadas solo se
   * anota en el libro, ligada a ellas, y responde la primera (solo número e id si es de una caja ajena).
   * @throws SuperaccesoNoVende, AccesoDenegado, TotalDeFacturaNoCuadra, CobroSobreElNetoDeRetencion y las del libro.
   */
  override async ejecutar(operador: Operador, solicitud: SolicitudDeVentaConFactura): Promise<Registrada> {
    try {
      return await super.ejecutar(operador, solicitud);
    } catch (error) {
      // Dos envíos a la vez: el segundo choca con la factura, la existencia o la clave; si la venta ya está, responde.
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
    factura: SolicitudDeVentaConFactura,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<Registrada> {
    const entrada = await this.autorizar(operador, factura, asignaciones);
    const hashDelContenido = hashDeVentaConFactura(factura);
    const previa = await this.ventaPrevia(entrada, hashDelContenido);
    if (previa) return previa;
    await this.dependencias.moduloDeFacturas.exigirActivo(operador);
    if (factura.ventasAnotadas?.length) return this.ligarConLoAnotado(entrada, factura);
    await this.exigirFacturaNueva(operador, factura.autorizacion);
    await this.liga.preguntar(operador, factura);
    const preparada = await this.preparador.preparar({ entrada, factura });
    await this.exigirInventarios(operador, preparada);
    const ventaId = randomUUID();
    const avisos = await this.guardado.guardar({ entrada, factura, preparada, ventaId, hashDelContenido });
    return { ...(await this.responder(ventaId)), avisos };
  }

  /** Antes que los conceptos y el resto: quien la registró en otra pestaña debe saber que ya quedó guardada. */
  private async exigirFacturaNueva(operador: Operador, autorizacion: string): Promise<void> {
    const documentoId = await this.dependencias.facturas.facturaConAutorizacion(operador, autorizacion);
    if (documentoId) throw new FacturaYaRegistrada(documentoId);
  }

  private async ligarConLoAnotado(
    { operador, asignaciones }: EntradaDeVenta,
    factura: SolicitudDeVentaConFactura,
  ): Promise<Registrada> {
    const { visible, ...ligada } = await this.liga.ligar(operador, factura, { puede: ventanasDe(asignaciones) });
    if (!visible) return { ...ligada, sinAcceso: true };
    return { ...(await this.responder(ligada.id)), avisos: ligada.avisos };
  }

  private async autorizar(
    operador: Operador,
    factura: SolicitudDeVentaConFactura,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<EntradaDeVenta> {
    const caja = await cajaParaVender(this.dependencias.cajas, factura.cajaId);
    if (!tienePermiso(asignaciones, PERMISO_TRANSCRIBIR)) {
      throw new AccesoDenegado('Registrar una venta con factura exige un permiso especial.');
    }
    if (caja.esDirecta && !tienePermiso(asignaciones, PERMISO_VENDER_SIN_TURNO)) {
      throw new AccesoDenegado('Vender en la caja directa, sin turno, exige un permiso especial.');
    }
    return { operador, solicitud: comoSolicitudDeVenta(factura), caja, asignaciones };
  }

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
    if (existente.hashDelContenido !== hash) return claveConOtraVenta(this.dependencias.consultas, existente.id);
    return this.responder(existente.id);
  }

  private responderElReintento(operador: Operador, factura: SolicitudDeVentaConFactura): Promise<VentaDto | null> {
    return this.dependencias.guardia.ejecutar(operador, this.requisito, () =>
      this.ventaPrevia({ operador, solicitud: comoSolicitudDeVenta(factura) }, hashDeVentaConFactura(factura)),
    );
  }

  private async responder(ventaId: string): Promise<VentaDto> {
    const venta = await this.dependencias.consultas.obtener(ventaId);
    return { ...venta, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId) };
  }

  private async exigirInventarios(operador: Operador, preparada: PreparacionConFactura): Promise<void> {
    if (lineasConDescarga(preparada.calculo.lineas).length === 0) return;
    await this.dependencias.modulos.exigirActivos(operador);
  }
}
