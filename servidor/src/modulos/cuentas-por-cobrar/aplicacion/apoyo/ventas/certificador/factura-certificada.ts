import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../../core/compartido/dominio/fecha-local.js';
import type {
  DteCertificado,
  SolicitudResuelta,
} from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { lineasFacturables } from '../../../../dominio/documento-por-certificar.js';
import { TotalCertificadoNoCuadra } from '../../../../dominio/errores-de-facturas.js';
import { lineasParaElLibro } from '../../../../dominio/venta-con-factura.js';
import type { OrdenesDeFactura } from '../../../puertos/puertos-de-facturas.js';
import type { VentaPorCertificar } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { RepositorioDeDocumentos } from '../../../puertos/puertos-de-documentos.js';
import type {
  CertificacionesDelCertificador,
  VentaPorRegistrarCertificada,
} from '../../../puertos/puertos-de-venta-certificada.js';
import type { ConsultasParaVender } from '../../../puertos/puertos-de-ventas.js';
import { pagosDelEvento } from '../pagos-de-los-eventos.js';

export interface DependenciasDeLaFactura {
  facturas: OrdenesDeFactura;
  documentosDeCartera: Pick<RepositorioDeDocumentos, 'buscarPorDocumentoDeLibro'>;
  certificaciones: CertificacionesDelCertificador;
  paraVender: ConsultasParaVender;
}

export interface Certificada {
  aviso: SolicitudResuelta & { dte: DteCertificado };
  venta: VentaPorRegistrarCertificada;
  factura: VentaPorCertificar;
}

/** Lo que quedó escrito de la factura. */
export interface FacturaEscrita {
  certificacionId: string;
  cargoId: string | null;
  /** Lo que el cargo debe: el total menos lo que el cliente retiene. */
  porCobrarCentavos: number;
  fechaDeEmision: string;
  numeroDeFactura: string;
}

/** Lo anotado en el Libro dice lo mismo que la venta. @throws TotalCertificadoNoCuadra */
function exigirElTotalDeLaVenta(venta: VentaPorCertificar, anotadoCentavos: number): void {
  if (anotadoCentavos !== venta.totalCentavos) {
    throw new TotalCertificadoNoCuadra(anotadoCentavos, venta.totalCentavos);
  }
}

/** El documento del Libro (que crea el cargo en la cartera) y, ligada a él y a su solicitud, la certificación. */
export class FacturaCertificada {
  constructor(private readonly dependencias: DependenciasDeLaFactura) {}

  async registrar(operador: Operador, datos: Certificada): Promise<FacturaEscrita> {
    const fechaDeEmision = fechaLocalEn(datos.aviso.dte.emitidoEn, ZONA_HORARIA_POR_OMISION);
    const registrada = await this.anotarEnElLibro(operador, datos, fechaDeEmision);
    exigirElTotalDeLaVenta(datos.factura, registrada.totalCentavos);
    const { serie, numero, documentoId, totalCentavos, retencionesCentavos } = registrada;
    const cargoId = datos.factura.clienteId ? await this.cargoDe(documentoId) : null;
    const certificacionId = await this.certificar(operador, datos, { serie, numero, documentoId, fechaDeEmision });
    return {
      ...{ certificacionId, cargoId, fechaDeEmision, numeroDeFactura: `${serie}-${numero}` },
      porCobrarCentavos: totalCentavos - retencionesCentavos,
    };
  }

  private async cargoDe(documentoId: string): Promise<string> {
    const cargo = await this.dependencias.documentosDeCartera.buscarPorDocumentoDeLibro(documentoId, false);
    if (!cargo) throw new RecursoNoEncontrado('El cargo de la factura');
    return cargo.id;
  }

  private async anotarEnElLibro(operador: Operador, datos: Certificada, fechaEmision: string) {
    const { aviso, factura } = datos;
    const { clase, identificacion, nombre } = factura.receptor;
    // Como en el XML: el combo no va, que sus componentes ya reparten su total.
    const lineas = lineasFacturables(factura.lineas);
    return this.dependencias.facturas.registrar(operador, {
      ...{ tipoDte: factura.tipoDte, serie: aviso.serie!, numero: aviso.numero! },
      ...{ autorizacionFel: aviso.autorizacion!, fechaEmision, tipoConfirmado: true },
      // Emitida tarde, el IVA se queda en el mes de la entrega.
      fechaDelImpuesto: factura.fechaDeEntrega,
      ...{ clienteId: factura.clienteId, localidadId: factura.localidadId },
      receptor: { tipoDeIdentificacion: clase, nit: identificacion, nombre },
      ivaDelDteCentavos: aviso.dte.ivaCentavos,
      lineas: lineasParaElLibro(
        lineas,
        lineas.map((linea) => linea.totalCentavos),
      ),
      ...(factura.clienteId ? {} : { cobradoEnLaVenta: await this.cobrado(datos) }),
      motivoDelMesDeclarado: aviso.motivoDelMesDeclarado,
    });
  }

  /** Sin ficha no hay recibo: el dinero va con la factura. */
  private async cobrado({ venta }: Certificada) {
    const pagos = await pagosDelEvento(this.dependencias.paraVender, {
      pagos: venta.pagos.map(({ id, medioId, monto }) => ({ id, medioId, montoCentavos: aCentavos(monto) })),
      recibos: [],
      esDirecta: venta.esDirecta,
    });
    return pagos.map(({ montoCentavos, destinoDelDinero }) => ({ montoCentavos, destinoDelDinero }));
  }

  /** La certificación de la factura, ligada al documento del libro y a la solicitud que la certificó. */
  certificar(
    { empresaId }: Operador,
    { aviso, factura }: Certificada,
    delLibro: { serie: string; numero: string; documentoId: string; fechaDeEmision: string },
  ): Promise<string> {
    const { dte, captura, certificadoEn } = aviso;
    // La de captura manual no está verificada: su XML lo trajo una persona y la firma no se comprueba.
    const automatica = captura === 'automatica';
    return this.dependencias.certificaciones.registrarDelCertificador({
      ...{ empresaId, solicitudId: aviso.solicitudId, captura, tipoDte: factura.tipoDte },
      verificacion: automatica ? 'verificado' : 'sin_verificar',
      verificadoEn: automatica ? certificadoEn : null,
      ...{ autorizacion: aviso.autorizacion!, serie: delLibro.serie, numero: delLibro.numero },
      ...{ fechaDeEmision: delLibro.fechaDeEmision, documentoDeLibroId: delLibro.documentoId },
      ...{ emitidoEn: dte.emitidoEn, certificadoEn: certificadoEn!, nitDelEmisor: dte.nitDelEmisor },
      codigoDeEstablecimiento: Number(dte.codigoDeEstablecimiento),
      ...{ nitDelCertificador: aviso.nitDelCertificador!, nombreDelCertificador: aviso.nombreDelCertificador },
      xmlArchivoId: aviso.xmlArchivoId!,
    });
  }
}
