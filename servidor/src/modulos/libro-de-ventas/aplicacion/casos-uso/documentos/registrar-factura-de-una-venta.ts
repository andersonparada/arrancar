import type {
  FacturaDeUnaVenta,
  FacturaDeUnaVentaRegistrada,
} from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { FacturaAnuladaEnLaSat } from '../../../dominio/errores-de-una-venta.js';
import { exigirFacturaDeUnaVenta } from '../../../dominio/factura-de-una-venta.js';
import type { RegistroDeDocumentoDeVentaDto } from '../../dto/documento-de-venta.dto.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import type { RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import type { RegistrarDocumentoDeVenta } from './registrar-documento-de-venta.js';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  registrar: RegistrarDocumentoDeVenta;
  reloj: Reloj;
  filasDeLaBandeja: Pick<RepositorioDeDteEmitidos, 'buscarPorAutorizacion'>;
}

/** La factura de una venta siempre va a la cartera: también de contado hay cargo, que el recibo paga completo. */
function solicitudDe({ lineas, ...factura }: FacturaDeUnaVenta): SolicitudDeDocumentoDeVenta {
  return {
    ...factura,
    tipo: null,
    tipoDeIdentificacion: null,
    nitReceptor: null,
    nombreReceptor: null,
    documentoAfectadoId: null,
    facturaAnterior: null,
    destino: 'cuentas-por-cobrar',
    ivaDelDte: null,
    observaciones: null,
    moduloDeOrigen: 'cuentas-por-cobrar',
    lineas: lineas.map((linea) => ({
      conceptoDeIngresoId: linea.conceptoDeIngresoId,
      descripcion: linea.descripcion,
      total: deCentavos(linea.totalCentavos),
      claseFiscal: linea.claseFiscal ?? null,
      tipo: null,
      otrosImpuestos: null,
    })),
  };
}

export function respuestaDe({ documento, avisos }: RegistroDeDocumentoDeVentaDto): FacturaDeUnaVentaRegistrada {
  return {
    documentoId: documento.id,
    serie: documento.serie!,
    numero: documento.numero,
    totalCentavos: aCentavos(documento.total),
    ivaCentavos: aCentavos(documento.iva),
    retencionesCentavos: documento.retenciones.reduce((suma, retencion) => suma + aCentavos(retencion.monto), 0),
    avisos,
  };
}

/**
 * Atiende `libro-de-ventas.registrar_documento` dentro de la transacción de la venta: es el registro de siempre del
 * libro, con la marca de que nació de una venta.
 */
export class RegistrarFacturaDeUnaVenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws TipoDeFacturaNoAdmitidoEnUnaVenta, FechaDeFacturaFutura y las de `RegistrarDocumentoDeVenta`. */
  async ejecutar(operador: Operador, factura: FacturaDeUnaVenta): Promise<FacturaDeUnaVentaRegistrada> {
    exigirFacturaDeUnaVenta(factura, await this.dependencias.reloj.hoy(operador));
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirQueLaSatNoLaTengaAnulada(factura.autorizacionFel);
      return respuestaDe(await this.dependencias.registrar.ejecutar(operador, solicitudDe(factura)));
    });
  }

  /** La fila queda bloqueada: la bandeja no la puede marcar anulada a mitad de la venta. */
  private async exigirQueLaSatNoLaTengaAnulada(autorizacionFel: string): Promise<void> {
    const fila = await this.dependencias.filasDeLaBandeja.buscarPorAutorizacion(autorizacionFel, true);
    if (fila?.instantanea().estadoSat !== 'anulado') return;
    throw new FacturaAnuladaEnLaSat('La SAT tiene anulada esta factura y no se puede registrar en una venta.');
  }
}
