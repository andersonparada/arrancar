import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoDeVentaParaLigar } from '../../../../core/contratos/documentos-para-ligar.contratos.js';
import { sumarDias } from '../../../dominio/edad.js';
import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';
import type { DocumentosParaLigarDto } from '../../dto/venta.dto.js';
import { ventaExistente, type DependenciasDeVentas } from './dependencias-de-ventas.js';

/** De otros clientes, solo los documentos de estos días antes de la venta de ganado en adelante. */
export const DIAS_DE_DOCUMENTOS_RECIENTES = 60;
export const MAXIMO_DE_DOCUMENTOS_PARA_LIGAR = 30;

/** Lo que hay que poder ver en el módulo dueño para que la lista lleve los montos. */
const PERMISO_DE_LOS_MONTOS: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'libro-de-ventas.documentos.ver',
  'cuentas-por-cobrar': 'cuentas-por-cobrar.ventas.ver',
};

interface Pedido {
  ventaId: string;
  modulo: ModuloDeDocumentoDeVenta;
}

const paraLaLista = (documento: DocumentoDeVentaParaLigar, conMontos: boolean) => ({
  referencia: documento.referencia,
  numero: documento.numero,
  fecha: documento.fechaEmision,
  cliente: documento.cliente,
  delCliente: documento.delCliente,
  total: conMontos ? deCentavos(documento.totalCentavos) : null,
  moneda: conMontos ? documento.moneda : null,
});

export class ListarDocumentosParaLigar {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Los documentos vigentes que se pueden ligar a la venta: los de su cliente y los recientes, sin los que ya respaldan
   * otra venta de ganado. Sin permiso de ver las ventas del módulo dueño, el servidor no manda los montos.
   * @throws RecursoNoEncontrado si la venta no existe o no se ve.
   * @throws ModuloNoDisponible si el módulo del documento no está activo.
   */
  ejecutar(operador: Operador, { ventaId, modulo }: Pedido): Promise<DocumentosParaLigarDto> {
    const { unidadDeTrabajo, repositorio, documentosDeVenta, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { clienteId, fecha } = (await ventaExistente(repositorio, ventaId)).instantanea();
      const documentos = await documentosDeVenta.paraLigar(operador, modulo, {
        clienteId,
        desde: sumarDias(fecha, -DIAS_DE_DOCUMENTOS_RECIENTES),
        excluir: await repositorio.documentosLigados(modulo),
        excluirFacturas: await repositorio.facturasLigadas(),
        limite: MAXIMO_DE_DOCUMENTOS_PARA_LIGAR,
      });
      const conMontos = await permisos.tiene(operador, PERMISO_DE_LOS_MONTOS[modulo]);
      return { documentos: documentos.map((documento) => paraLaLista(documento, conMontos)) };
    });
  }
}
