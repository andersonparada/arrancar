import type { DuenosDeEmpresas } from '../../../../core/autorizacion/aplicacion/puertos/duenos-de-empresas.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type {
  DocumentoRevisado,
  DocumentosProtegidos,
} from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CierreSinSegundaPersona } from '../../../dominio/errores-de-facturas.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { AVISO_DEL_CIERRE, avisoDelMesDelIva } from '../../../dominio/rechazada-de-otro-mes.js';
import type { AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import type { CierresSinFactura } from '../../puertos/puertos-de-cierres.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../../apoyo/ventas/dependencias-de-cartera-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import {
  soltarLaSustituta,
  tomarRechazada,
  type DependenciasDeRechazada,
  type VentaRechazada,
} from '../../apoyo/ventas/rechazada/rechazada-por-resolver.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Dueño de la constancia: solo se sirve desde la ruta del cierre. */
export const RECURSO_DE_CIERRES = 'cuentas-por-cobrar.cierres-sin-factura';

const LARGO_MAXIMO_DEL_MOTIVO = 300;

export interface CierrePedido {
  ventaId: string;
  motivo: string;
  constancia: { contenido: Buffer; nombre: string | null };
  autorizacionId: string | null;
}

export type DependenciasDeCerrarSinFactura = DependenciasDeRechazada & {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  modulos: ModulosDeLaCertificacion;
  documentos: DocumentosProtegidos;
  autorizaciones: AutorizacionesDeCaja;
  duenos: DuenosDeEmpresas;
  cierres: CierresSinFactura;
  consultas: ConsultasDeVentas;
  cartera: DependenciasDeCarteraDeVenta;
};

/**
 * El cierre con motivo (FEL-C18A): la venta queda para siempre sin factura válida y su IVA sigue declarado. Lo autoriza
 * otra persona; el dueño puede solo, como en los demás módulos. Deja de impedir cerrar la conexión y apagar el módulo.
 */
export class CerrarSinFactura extends CasoDeUsoConFuncion<CierrePedido, VentaDto, DocumentoRevisado> {
  readonly requisito = segunLaOperacion('Cierra la factura de una venta ya hecha: no mueve caja ni cartera.');

  constructor(private readonly dependencias: DependenciasDeCerrarSinFactura) {
    super(dependencias.guardia);
  }

  /** La constancia se revisa fuera de la transacción: qpdf tarda. */
  protected override antesDeAbrir(operador: Operador, { constancia }: CierrePedido): Promise<DocumentoRevisado> {
    return this.dependencias.documentos.revisar(operador, constancia.contenido, constancia.nombre);
  }

  /**
   * @throws RecursoNoEncontrado, NoHayQueSustituir, VentaCerradaSinFactura, VentaInvalida, SustitutaEnCamino,
   *   AutorizacionRequerida, AutorizacionInvalida o CierreSinSegundaPersona.
   */
  protected async correr(operador: Operador, pedido: CierrePedido, revisada: DocumentoRevisado): Promise<VentaDto> {
    const { modulos, consultas, cartera, solicitudes } = this.dependencias;
    await modulos.exigirActivos(operador);
    const motivo = motivoDelCierre(pedido.motivo);
    const venta = await tomarRechazada(this.dependencias, pedido.ventaId);
    await soltarLaSustituta(this.dependencias, operador, pedido.ventaId);
    const autorizadaPor = await this.autorizar(operador, pedido, venta);
    const anterior = await consultas.obtener(pedido.ventaId);
    await this.guardar(operador, { pedido: { ...pedido, motivo }, venta, revisada, autorizadaPor });
    await solicitudes.resolverRechazada(operador, pedido.ventaId, { como: 'cierre_con_motivo' });
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: pedido.ventaId, accion: 'cerrar', motivo, anterior },
    });
    const avisos = [AVISO_DEL_CIERRE, avisoDelMesDelIva(venta.fechaDeEntrega!)];
    const despues = await consultas.obtener(pedido.ventaId);
    return { ...despues, avisos, recibos: await recibosDeLaVenta(cartera, pedido.ventaId) };
  }

  private async autorizar(
    operador: Operador,
    { ventaId, autorizacionId }: CierrePedido,
    { cajaId, totalCentavos }: VentaRechazada,
  ): Promise<string> {
    const { autorizadaPor } = await new AutorizacionesDeVenta(this.dependencias.autorizaciones).gastar(operador, {
      autorizacionId,
      operacion: { accion: 'cerrar_sin_factura', cajaId, referencia: ventaId, montoEnCentavos: totalCentavos },
    });
    if (autorizadaPor === operador.usuarioId && !(await this.dependencias.duenos.elUsuarioPuedeActuarSolo())) {
      throw new CierreSinSegundaPersona();
    }
    return autorizadaPor;
  }

  private async guardar(
    operador: Operador,
    datos: { pedido: CierrePedido; venta: VentaRechazada; revisada: DocumentoRevisado; autorizadaPor: string },
  ): Promise<void> {
    const { documentos, cierres } = this.dependencias;
    const { pedido, venta, revisada, autorizadaPor } = datos;
    const archivo = await documentos.guardarRevisado(operador, revisada, { recursoDueno: RECURSO_DE_CIERRES });
    const certificacionId = venta.certificacion.id;
    await cierres.registrar({
      ...{ empresaId: operador.empresaId, ventaId: pedido.ventaId, certificacionId, motivo: pedido.motivo },
      ...{ constanciaArchivoId: archivo.id, autorizadaPor, autorizacionId: pedido.autorizacionId! },
    });
  }
}

function motivoDelCierre(motivo: string): string {
  const texto = motivo.trim();
  if (!texto || texto.length > LARGO_MAXIMO_DEL_MOTIVO) {
    throw new VentaInvalida(`Escriba el motivo del cierre (hasta ${LARGO_MAXIMO_DEL_MOTIVO} caracteres).`);
  }
  return texto;
}
