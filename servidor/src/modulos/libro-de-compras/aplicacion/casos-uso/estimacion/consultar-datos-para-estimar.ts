import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  DatosParaEstimarUnaCompra,
  PedidoDeDatosParaEstimar,
} from '../../../../core/contratos/libro-de-compras-estimacion.contratos.js';
import { calcularIdp } from '../../../dominio/calculo-de-linea.js';
import { LineaInvalida } from '../../../dominio/errores-de-calculo.js';
import { primerDiaDelMes } from '../../../dominio/periodo-del-libro.js';
import type {
  CatalogosParaDocumentos,
  CombustibleConTasa,
  LectorDeConfiguracionFiscal,
} from '../../puertos/puertos-de-documentos.js';
import type {
  RepositorioDeDatosFiscalesDeEmpresa,
  RepositorioDeDatosFiscalesDeProveedor,
} from '../../puertos/repositorios-de-datos-fiscales.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  datosFiscalesDeProveedor: RepositorioDeDatosFiscalesDeProveedor;
  catalogos: CatalogosParaDocumentos;
  configuracion: LectorDeConfiguracionFiscal;
}

type Pedido = PedidoDeDatosParaEstimar['combustibles'];

/** El IDP de cada combustible pedido, con la vigencia que regía ese día. */
function idpDeCadaUno(pedidos: Pedido, catalogo: readonly CombustibleConTasa[]) {
  return pedidos.map(({ combustibleId, galones }) => {
    const combustible = catalogo.find((c) => c.combustibleId === combustibleId);
    if (!combustible) throw new RecursoNoEncontrado('El combustible');
    const { vigencia, nombre } = combustible;
    if (!vigencia) throw new LineaInvalida(`El combustible ${nombre} no tiene IDP registrado para esa fecha.`);
    const { idpPorGalon, porcentajeDeEtanol, ivaExento } = vigencia;
    return { idpCentavos: calcularIdp({ galones, idpPorGalon, porcentajeDeEtanol }), ivaExento };
  });
}

/**
 * Atiende `libro-de-compras.datos_para_estimar_compra`: los regímenes, la tasa del IVA y el IDP con que Inventarios
 * estima el costo de lo que llega sin factura. Corre en la transacción de quien pregunta.
 */
export class ConsultarDatosParaEstimar {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si un combustible no existe; LineaInvalida si no tiene IDP o los galones no son válidos. */
  ejecutar(operador: Operador, pedido: PedidoDeDatosParaEstimar): Promise<DatosParaEstimarUnaCompra> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { datosFiscalesDeEmpresa, datosFiscalesDeProveedor, catalogos, configuracion } = this.dependencias;
      const periodo = primerDiaDelMes(pedido.fecha);
      const empresa = await datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, periodo);
      const proveedor = await datosFiscalesDeProveedor.buscar(pedido.proveedorId);
      const ids = pedido.combustibles.map((c) => c.combustibleId);
      const catalogo = await catalogos.combustiblesConTasa(ids, pedido.fecha);
      return {
        regimenDeLaEmpresa: empresa?.instantanea().regimenIva ?? null,
        empresaConCredito: empresa?.daCreditoFiscal() ?? false,
        regimenDelProveedor: proveedor?.instantanea().regimenIva ?? null,
        tasaDeIva: (await configuracion.paraEmpresa(operador)).tasaDeIva,
        combustibles: idpDeCadaUno(pedido.combustibles, catalogo),
      };
    });
  }
}
