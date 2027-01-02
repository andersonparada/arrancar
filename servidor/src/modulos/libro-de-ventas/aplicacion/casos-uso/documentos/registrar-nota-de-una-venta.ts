import type {
  FacturaDeUnaVentaRegistrada,
  NotaDeUnaVenta,
} from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import type { RegistrarDocumentoDeVenta } from './registrar-documento-de-venta.js';
import { delReceptor, respuestaDe } from './registrar-factura-de-una-venta.js';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  registrar: RegistrarDocumentoDeVenta;
}

/** La nota corrige la factura de la venta y va a la cartera, como ella. */
function solicitudDe(nota: NotaDeUnaVenta): SolicitudDeDocumentoDeVenta {
  const { lineas, documentoDeLaFacturaId, ivaDelDteCentavos, motivoDelMesDeclarado, receptor, ...resto } = nota;
  const { reemplazaNotaRechazada: _, ...datos } = resto;
  return {
    ...datos,
    tipo: null,
    localidadId: null,
    ...delReceptor({ receptor }),
    documentoAfectadoId: documentoDeLaFacturaId,
    facturaAnterior: null,
    destino: 'cuentas-por-cobrar',
    ivaDelDte: ivaDelDteCentavos === null ? null : deCentavos(ivaDelDteCentavos),
    observaciones: null,
    moduloDeOrigen: 'cuentas-por-cobrar',
    lineas: lineas.map((linea) => ({
      conceptoDeIngresoId: linea.conceptoDeIngresoId,
      descripcion: linea.descripcion,
      total: deCentavos(linea.totalCentavos),
      claseFiscal: linea.claseFiscal ?? null,
      tipo: linea.tipo ?? null,
      otrosImpuestos: null,
    })),
  };
}

/** Atiende `libro-de-ventas.registrar_nota_de_una_venta` dentro de la transacción de la devolución. */
export class RegistrarNotaDeUnaVenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws Las de `RegistrarDocumentoDeVenta`: tope de las notas, cliente, fechas y número repetido. */
  ejecutar(operador: Operador, nota: NotaDeUnaVenta): Promise<FacturaDeUnaVentaRegistrada> {
    const { motivoDelMesDeclarado, reemplazaNotaRechazada: yaEnLaCartera } = nota;
    const opciones = { motivoDelMesDeclarado, yaEnLaCartera };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      respuestaDe(await this.dependencias.registrar.ejecutar(operador, solicitudDe(nota), opciones)),
    );
  }
}
