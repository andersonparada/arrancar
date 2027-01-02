import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RevisionDeFacturaPorEmitir } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { calcularLineas, type LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import { DatosFiscalesDeCliente } from '../../../dominio/datos-fiscales-de-cliente.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { cobraIva, type RegimenDelMes } from '../../../dominio/regimen-de-la-empresa.js';
import { proponerRetenciones } from '../../../dominio/retenciones/retenciones-esperadas.js';
import { resolverTipoDeDocumento } from '../../../dominio/resolver-tipo.js';
import { totalesDelDocumento } from '../../../dominio/totales-del-documento.js';
import type { TipoDeDocumento } from '../../../dominio/tipos-de-documento.js';
import type { RepositorioDeDatosFiscalesDeCliente } from '../../puertos/repositorio-de-datos-fiscales-de-cliente.js';
import type { LectorDeConfiguracionDeRetenciones } from '../../puertos/puertos-de-retenciones.js';
import type {
  CatalogosParaDocumentos,
  HistorialFiscalParaVentas,
  LectorDeConfiguracionDeVentas,
} from '../../puertos/puertos-de-documentos.js';
import { resolverLineas } from './resolutor-de-lineas.js';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  historial: HistorialFiscalParaVentas;
  configuracion: LectorDeConfiguracionDeVentas;
  catalogos: Pick<CatalogosParaDocumentos, 'conceptos'>;
  datosFiscales: Pick<RepositorioDeDatosFiscalesDeCliente, 'buscar'>;
  configuracionDeRetenciones: LectorDeConfiguracionDeRetenciones;
}

interface Calculado {
  tipo: TipoDeDocumento;
  regimen: RegimenDelMes;
  lineas: LineaCalculada[];
}

/** Lo que se sabe de una factura antes de certificarla: que sus conceptos sirven y qué le retendrá el cliente. */
export class RevisarFacturaPorEmitir {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado o ConceptoDeIngresoInactivo por un concepto que no sirve. */
  ejecutar(operador: Operador, factura: RevisionDeFacturaPorEmitir): Promise<{ retencionesCentavos: number }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const calculado = await this.calcular(operador, factura);
      if (!calculado || factura.clienteId === null) return { retencionesCentavos: 0 };
      return { retencionesCentavos: await this.retenciones(operador, factura.clienteId, calculado) };
    });
  }

  private async calcular(operador: Operador, factura: RevisionDeFacturaPorEmitir): Promise<Calculado | null> {
    const { historial, configuracion, catalogos } = this.dependencias;
    const { lineas } = await resolverLineas(catalogos, factura.lineas.map(comoLineaPedida));
    const periodo = primerDiaDelMes(factura.fechaEmision);
    const regimen = await historial.regimenEn(operador.empresaId, periodo, false);
    // Sin historial fiscal lo rechaza Factura electrónica, que dice qué falta.
    if (!regimen) return null;
    const { tipo } = resolverTipoDeDocumento({ tipo: null, tipoDte: factura.tipoDte, autorizacionFel: 'por-emitir' });
    const { tasaDeIva } = await configuracion.paraEmpresa(operador);
    const iva = cobraIva({ regimen: regimen.regimenIva, tipo, tipoDeLaFactura: null });
    return { tipo, regimen, lineas: calcularLineas(lineas, { cobraIva: iva, tasaDeIva }) };
  }

  private async retenciones(operador: Operador, clienteId: string, calculado: Calculado): Promise<number> {
    const datos = await this.dependencias.datosFiscales.buscar(clienteId);
    const esperadas = proponerRetenciones({
      ...calculado,
      cliente: (datos ?? DatosFiscalesDeCliente.porOmision()).instantanea(),
      totales: totalesDelDocumento(calculado.lineas),
      configuracion: await this.dependencias.configuracionDeRetenciones.paraEmpresa(operador),
    });
    return esperadas.reduce((suma, retencion) => suma + retencion.monto, 0);
  }
}

const comoLineaPedida = (linea: RevisionDeFacturaPorEmitir['lineas'][number]) => ({
  conceptoDeIngresoId: linea.conceptoDeIngresoId,
  descripcion: linea.descripcion,
  total: deCentavos(linea.totalCentavos),
  claseFiscal: linea.claseFiscal ?? null,
  tipo: linea.tipo ?? null,
  otrosImpuestos: null,
});
