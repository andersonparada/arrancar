import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { estadoDelCotejo, type Diferencia, type MotivoSinComprobar } from '../../../dominio/cotejo.js';
import { deDiezmilesimas } from '../../../dominio/cantidades.js';
import { deCentavos, enLaMonedaDelDocumento } from '../../../dominio/liga-con-factura.js';
import type {
  CotejoDeDocumentoDto,
  CotejoDeOrdenDto,
  DiferenciaDto,
  FacturaPorLigarDto,
  FacturasDeLaOrdenDto,
  LineaCotejadaDto,
} from '../../dto/factura.dto.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { DocumentoDeCompra, Excepcion } from '../../puertos/facturas.js';
import { ordenLeida } from '../ordenes/dependencias.js';
import { cotejarDocumentos, recibidaYFacturada, type LineaCotejada, type OrdenCotejada } from './cotejar.js';
import type { DependenciasDeFacturas } from './dependencias.js';

/** Aceptada mientras la diferencia no haya crecido. */
export const diferenciaDto =
  (excepciones: readonly Excepcion[], conMontos: boolean) =>
  ({ clase, monto }: Diferencia): DiferenciaDto => ({
    clase,
    monto: conMontos ? deCentavos(monto) : null,
    aceptada: excepciones.some((e) => e.clase === clase && e.monto >= monto),
  });

function lineaDto(orden: OrdenDto, { cifras, cotejo }: LineaCotejada, conMontos: boolean): LineaCotejadaDto {
  const linea = orden.lineas.find((l) => l.id === cifras.lineaId)!;
  const { recibida, facturada } = recibidaYFacturada(cifras);
  return {
    lineaDeOrdenId: linea.id,
    descripcion: linea.descripcion,
    unidadNombre: linea.unidadNombre,
    pedida: linea.cantidad,
    recibida: deDiezmilesimas(recibida),
    facturada: deDiezmilesimas(facturada),
    estado: estadoDelCotejo(cotejo.diferencias.length, cotejo.impedimento ? 1 : 0),
    motivo: cotejo.impedimento,
    diferencias: cotejo.diferencias.map(diferenciaDto([], conMontos)),
    precioMenor: cotejo.precioMenor,
  };
}

function cotejoDeOrden(
  orden: OrdenDto,
  cotejada: OrdenCotejada,
  { excepciones, conMontos }: { excepciones: Excepcion[]; conMontos: boolean },
): CotejoDeOrdenDto {
  const impedimentos = cotejada.lineas.filter((l) => l.cotejo.impedimento).length;
  const porPedir = cotejada.diferencias.reduce((suma, d) => suma + d.monto, 0n);
  return {
    estado: estadoDelCotejo(cotejada.diferencias.length, impedimentos),
    diferencias: cotejada.diferencias.map(diferenciaDto(excepciones, conMontos)),
    porPedir: conMontos && porPedir > 0n ? deCentavos(porPedir) : null,
    lineas: cotejada.lineas.map((linea) => lineaDto(orden, linea, conMontos)),
  };
}

export class ConsultarFacturasDeOrden {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /** Lo ligado a la orden y su cotejo. @throws RecursoNoEncontrado si no existe o no es visible. */
  ejecutar(operador: Operador, ordenId: string, verPrecios: boolean): Promise<FacturasDeLaOrdenDto> {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenLeida(this.dependencias, ordenId);
      const ligadas = await facturas.facturasDeLaOrden(ordenId);
      const cotejadas = await cotejarDocumentos(
        this.dependencias,
        operador,
        ligadas.map((f) => f.documentoId),
      );
      const cotejada = cotejadas.find((c) => c.ordenId === ordenId);
      const excepciones = await facturas.excepciones([ordenId]);
      return {
        facturas: verPrecios
          ? ligadas
          : ligadas.map((f) => ({ ...f, partes: f.partes.map((p) => ({ ...p, total: null })) })),
        cotejo: cotejada ? cotejoDeOrden(orden, cotejada, { excepciones, conMontos: verPrecios }) : null,
      };
    });
  }
}

export class ListarFacturasPorLigar {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /** Los documentos del proveedor de la orden que todavía tienen algo sin ligar. @throws RecursoNoEncontrado. */
  ejecutar(operador: Operador, ordenId: string): Promise<FacturaPorLigarDto[]> {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { proveedorId } = await ordenLeida(this.dependencias, ordenId);
      const documentos = await facturas.delProveedor(proveedorId);
      const ligado = await facturas.ligado(documentos.flatMap((d) => d.lineas.map((l) => l.lineaId)));
      return documentos.flatMap((documento) => {
        const lineas = documento.lineas.flatMap((linea) => {
          const { lineaId, numero, descripcion } = linea;
          const { total, libre } = enLaMonedaDelDocumento(linea, ligado.get(lineaId));
          return libre > 0n
            ? [{ lineaId, numero, descripcion, total: deCentavos(total), libre: deCentavos(libre) }]
            : [];
        });
        const { id: documentoId, tipo, numero, fecha, moneda } = documento;
        return lineas.length > 0 ? [{ documentoId, tipo, numero, fecha, moneda, lineas }] : [];
      });
    });
  }
}

export class CotejarDocumento {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Cómo calza un documento con lo pedido y recibido, mirando toda la empresa. Lo de una orden que el usuario no ve solo
   * dice qué clase de diferencia hay. Si algo no se pudo revisar, nunca dice que coincide.
   * @throws RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, documentoId: string, verPrecios: boolean): Promise<CotejoDeDocumentoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await this.dependencias.facturas.documento(documentoId);
      if (!documento) throw new RecursoNoEncontrado('El documento');
      const cotejadas = await cotejarDocumentos(this.dependencias, operador, [documentoId]);
      if (cotejadas.length === 0) return { estado: 'sin_orden' as const, motivos: [], diferencias: [] };
      const motivos = await this.motivos(documento, cotejadas);
      const diferencias = await this.diferencias(cotejadas, verPrecios);
      return { estado: estadoDelCotejo(diferencias.length, motivos.length), motivos, diferencias };
    });
  }

  private async motivos(documento: DocumentoDeCompra, cotejadas: OrdenCotejada[]): Promise<MotivoSinComprobar[]> {
    const lineas = cotejadas.flatMap((c) => c.lineas);
    const motivos = new Set(lineas.flatMap((l) => (l.cotejo.impedimento ? [l.cotejo.impedimento] : [])));
    const ligado = await this.dependencias.facturas.ligado(documento.lineas.map((l) => l.lineaId));
    if (documento.lineas.some((l) => l.total - (ligado.get(l.lineaId)?.total ?? 0n) > 0n))
      motivos.add('parte_sin_orden');
    return [...motivos];
  }

  private async diferencias(cotejadas: OrdenCotejada[], verPrecios: boolean): Promise<DiferenciaDto[]> {
    const { facturas, consultas } = this.dependencias;
    const excepciones = await facturas.excepciones(cotejadas.map((c) => c.ordenId));
    const todas: DiferenciaDto[] = [];
    for (const { ordenId, diferencias } of cotejadas) {
      const visible = (await consultas.obtener(ordenId)) !== null;
      const suyas = excepciones.filter((e) => e.ordenId === ordenId);
      todas.push(...diferencias.map(diferenciaDto(suyas, visible && verPrecios)));
    }
    return todas;
  }
}
