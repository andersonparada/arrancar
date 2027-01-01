import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../../core/compartido/dominio/identificador.js';
import { esAvisoDeLimite } from '../../../../dominio/avisos.js';
import { exigirCobroDentroDelNeto, lineasParaElLibro } from '../../../../dominio/venta-con-factura.js';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import type { FormaDeLaVenta } from '../venta-preparada.js';
import type { DependenciasDeVentasConFactura } from './dependencias-de-ventas-con-factura.js';
import type { PreparacionConFactura } from './preparar-venta-con-factura.js';

export interface FacturaPorRegistrar {
  factura: SolicitudDeVentaConFactura;
  preparada: PreparacionConFactura;
}

/** Lo que la venta necesita de su factura ya anotada. */
export interface FacturaDeLaVenta {
  certificacionId: string;
  cargoId: string;
  forma: FormaDeLaVenta;
  /** «SERIE-NÚMERO», como lo muestran los reportes. */
  numeroDeFactura: string;
  avisos: string[];
}

/**
 * Anota la factura en el Libro de ventas, que crea su cargo en la cartera, y guarda la certificación transcrita con
 * la serie y el número tal como el libro los dejó.
 */
export class RegistrarFacturaDeLaVenta {
  constructor(private readonly dependencias: DependenciasDeVentasConFactura) {}

  async registrar(operador: Operador, datos: FacturaPorRegistrar): Promise<FacturaDeLaVenta> {
    const { factura, preparada } = datos;
    const registrada = await this.anotarEnElLibro(operador, datos);
    exigirCobroDentroDelNeto({
      totalEnCentavos: preparada.calculo.totalEnCentavos,
      pagadoEnCentavos: preparada.pagadoEnCentavos,
      retencionesEnCentavos: registrada.retencionesCentavos,
    });
    const cargo = await this.dependencias.documentosDeCartera.buscarPorDocumentoDeLibro(registrada.documentoId, false);
    if (!cargo) throw new RecursoNoEncontrado('El cargo de la factura');
    const { serie, numero, documentoId } = registrada;
    const certificacionId = await this.dependencias.certificaciones.registrar({
      ...{ empresaId: operador.empresaId, autorizacion: factura.autorizacion, tipoDte: factura.tipoDte },
      ...{ serie, numero, fechaDeEmision: factura.fechaDeEmision, documentoDeLibroId: documentoId },
      nitDelEmisor: preparada.fiscal.nit!,
    });
    return {
      certificacionId,
      cargoId: cargo.id,
      forma: await this.formaDe(operador, factura),
      numeroDeFactura: `${serie}-${numero}`,
      avisos: registrada.avisos.filter((aviso) => !esAvisoDeLimite(aviso)),
    };
  }

  private anotarEnElLibro(operador: Operador, { factura, preparada }: FacturaPorRegistrar) {
    const { lineas } = preparada.calculo;
    return this.dependencias.facturas.registrar(operador, {
      ...{ tipoDte: factura.tipoDte, serie: factura.serie, numero: factura.numero },
      ...{ autorizacionFel: factura.autorizacion, fechaEmision: factura.fechaDeEmision },
      ...{ clienteId: factura.clienteId, localidadId: factura.localidadId },
      tipoConfirmado: factura.tipoConfirmado ?? false,
      // Con «es otra venta» el libro deja en la auditoría lo que había encontrado.
      esOtraVenta: factura.esOtraVenta ?? false,
      lineas: lineasParaElLibro(
        lineas,
        lineas.map((linea) => aCentavos(linea.total)),
      ),
    });
  }

  private async formaDe({ empresaId }: Operador, { tipoDte, localidadId }: SolicitudDeVentaConFactura) {
    const { id, nombre } = await this.dependencias.formasDeFactura.de({ empresaId, tipoDte, localidadId });
    return {
      id: Identificador.desde<'FormaDeVenta'>(id),
      nombre,
      tituloDelComprobante: 'Comprobante de venta' as const,
      plantilla: 'ticket_80' as const,
      admiteCredito: true,
    };
  }
}
