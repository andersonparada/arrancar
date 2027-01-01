import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos, enLaMonedaDelDocumento } from '../../../dominio/liga-con-factura.js';
import type { FacturaPorLigarDto } from '../../dto/factura.dto.js';
import type { DocumentoDeCompra, RecibidoDirecto } from '../../puertos/facturas.js';
import { ordenLeida } from '../ordenes/dependencias.js';
import type { DependenciasDeFacturas } from './dependencias.js';

const CUANTOS = 100;

/** Por línea de la factura, lo recibido directo de cada línea de la orden. */
const directoDe = (directos: readonly RecibidoDirecto[], lineaId: string): Record<string, string | null> =>
  Object.fromEntries(
    directos.filter((d) => d.lineaDeDocumentoId === lineaId).map((d) => [d.lineaDeOrdenId, d.cantidad]),
  );

export class ListarFacturasPorLigar {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Los documentos del proveedor de la orden que todavía tienen algo sin ligar, hasta los 100 más nuevos.
   * @throws RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, ordenId: string): Promise<FacturaPorLigarDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { proveedorId } = await ordenLeida(this.dependencias, ordenId);
      const porLigar = await this.sinLigar(proveedorId);
      const lineaIds = porLigar.flatMap((d) => d.lineas.map((l) => l.lineaId));
      const directos = await this.dependencias.facturas.directoPorLigar(ordenId, lineaIds);
      return porLigar.map((documento) => ({
        ...documento,
        lineas: documento.lineas.map((l) => ({ ...l, recibidoDirecto: directoDe(directos, l.lineaId) })),
      }));
    });
  }

  /** Se sigue con la página siguiente mientras falten: lo ya ligado no le quita el lugar a una factura vieja. */
  private async sinLigar(proveedorId: string) {
    const encontrados: ReturnType<typeof conLoLibre>[] = [];
    for (let saltar = 0; encontrados.length < CUANTOS;) {
      const pagina = await this.dependencias.facturas.delProveedor(proveedorId, saltar);
      if (pagina.length === 0) break;
      saltar += pagina.length;
      encontrados.push(...(await this.conAlgoLibre(pagina)));
    }
    return encontrados.slice(0, CUANTOS);
  }

  private async conAlgoLibre(pagina: readonly DocumentoDeCompra[]) {
    const documentos = pagina.filter((d) => !d.respaldaRecibos);
    const ligado = await this.dependencias.facturas.ligado(documentos.flatMap((d) => d.lineas.map((l) => l.lineaId)));
    return documentos.map((d) => conLoLibre(d, ligado)).filter((d) => d.lineas.length > 0);
  }
}

type Ligados = Awaited<ReturnType<DependenciasDeFacturas['facturas']['ligado']>>;

function conLoLibre({ id, tipo, numero, fecha, moneda, lineas }: DocumentoDeCompra, ligado: Ligados) {
  const libres = lineas.flatMap((linea) => {
    const { lineaId, numero: posicion, descripcion } = linea;
    const { total, libre } = enLaMonedaDelDocumento(linea, ligado.get(lineaId));
    const datos = { lineaId, numero: posicion, descripcion, total: deCentavos(total), libre: deCentavos(libre) };
    return libre > 0n ? [datos] : [];
  });
  return { documentoId: id, tipo, numero, fecha, moneda, lineas: libres };
}
