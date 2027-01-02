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

/** El receptor como va en el DTE; sin él, el del cliente. El libro admite hasta 200 caracteres de nombre. */
export const delReceptor = ({ receptor }: Pick<FacturaDeUnaVenta, 'receptor'>) => ({
  tipoDeIdentificacion: receptor?.tipoDeIdentificacion ?? null,
  nitReceptor: receptor?.nit ?? null,
  nombreReceptor: receptor?.nombre.slice(0, 200) ?? null,
});

const lineaDelDocumento = (linea: FacturaDeUnaVenta['lineas'][number]) => ({
  conceptoDeIngresoId: linea.conceptoDeIngresoId,
  descripcion: linea.descripcion,
  total: deCentavos(linea.totalCentavos),
  claseFiscal: linea.claseFiscal ?? null,
  tipo: linea.tipo ?? null,
  otrosImpuestos: null,
});

/** La que cubre ventas ya anotadas no nace de una venta: se anula desde el libro, que las suelta. */
function sobreLoAnotado(factura: FacturaDeUnaVenta) {
  const { ventasAnotadas, esOtraVenta, motivoDelImpuesto, facturaDelDia, motivoDeLaFacturaDelDia } = factura;
  return {
    facturaDelDia: facturaDelDia ?? false,
    motivoDeLaFacturaDelDia: motivoDeLaFacturaDelDia ?? null,
    ventasAnotadas: ventasAnotadas ?? null,
    esOtraVenta: esOtraVenta ?? false,
    motivoDelImpuesto: motivoDelImpuesto ?? null,
    moduloDeOrigen: ventasAnotadas?.length ? null : ('cuentas-por-cobrar' as const),
  };
}

/** La factura de una venta con cliente va a la cartera: también de contado hay cargo, que el recibo paga completo. */
function solicitudDe(factura: FacturaDeUnaVenta): SolicitudDeDocumentoDeVenta {
  const { lineas, receptor, ivaDelDteCentavos, clienteId } = factura;
  return {
    tipoDte: factura.tipoDte,
    serie: factura.serie,
    numero: factura.numero,
    autorizacionFel: factura.autorizacionFel,
    fechaEmision: factura.fechaEmision,
    fechaDelImpuesto: factura.fechaDelImpuesto ?? null,
    localidadId: factura.localidadId,
    tipoConfirmado: factura.tipoConfirmado ?? false,
    clienteId,
    ...delReceptor({ receptor }),
    tipo: null,
    documentoAfectadoId: null,
    facturaAnterior: null,
    destino: clienteId ? 'cuentas-por-cobrar' : 'ninguno',
    ...sobreLoAnotado(factura),
    // Un IVA de cero en el XML es un dato, no la falta de él.
    ivaDelDte: typeof ivaDelDteCentavos === 'number' ? deCentavos(ivaDelDteCentavos) : null,
    observaciones: null,
    lineas: lineas.map(lineaDelDocumento),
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
      const { cobradoEnLaVenta, motivoDelMesDeclarado } = factura;
      const opciones = { cobradoEnLaVenta, motivoDelMesDeclarado };
      return respuestaDe(await this.dependencias.registrar.ejecutar(operador, solicitudDe(factura), opciones));
    });
  }

  /** La fila queda bloqueada: la bandeja no la puede marcar anulada a mitad de la venta. */
  private async exigirQueLaSatNoLaTengaAnulada(autorizacionFel: string): Promise<void> {
    const fila = await this.dependencias.filasDeLaBandeja.buscarPorAutorizacion(autorizacionFel, true);
    if (fila?.instantanea().estadoSat !== 'anulado') return;
    throw new FacturaAnuladaEnLaSat('La SAT tiene anulada esta factura y no se puede registrar en una venta.');
  }
}
