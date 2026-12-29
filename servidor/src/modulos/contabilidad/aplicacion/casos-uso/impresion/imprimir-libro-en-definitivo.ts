import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeFolios, exigirFoliosSuficientes } from '../../../dominio/impresion/habilitacion-de-folios.js';
import { NOMBRE_LEGAL_DEL_LIBRO, type SolicitudDeLibro } from '../../../dominio/impresion/libros.js';
import { mesesDeLaSolicitud } from '../../../dominio/impresion/solicitud-de-libro.js';
import { aImpresionDto, type ResultadoDeImpresionDto } from '../../dto/impresion.dto.js';
import type { FoliosDelLibro } from '../../puertos/puertos-de-impresion.js';
import {
  RECURSO_DE_IMPRESIONES,
  VERSION_DE_PLANTILLA,
  type DependenciasDeImpresion,
} from './dependencias-de-impresion.js';
import { PreparadorDeImpresion, datosDelPdf, type LibroPreparado } from './preparador-de-impresion.js';
import { ReglasDeImpresionDefinitiva } from './reglas-de-impresion-definitiva.js';

interface FoliosAsignados {
  folios: FoliosDelLibro;
  primero: number;
  ultimo: number;
}

/**
 * Imprime un libro en definitivo (`impresiones.imprimir`): cierra el trato de los folios en una sola transacción.
 * Toma los folios del libro (las impresiones se ordenan), rechaza lo que pase del rango habilitado (P-7), dibuja el PDF
 * con el folio y la resolución en cada hoja, guarda el anexo del Diario resumido, agrega la impresión, avanza el
 * último folio y deja definitivos los meses impresos.
 */
export class ImprimirLibroEnDefinitivo {
  private readonly preparador: PreparadorDeImpresion;
  private readonly reglas: ReglasDeImpresionDefinitiva;

  constructor(private readonly dependencias: DependenciasDeImpresion) {
    this.preparador = new PreparadorDeImpresion(dependencias);
    this.reglas = new ReglasDeImpresionDefinitiva(dependencias);
  }

  /**
   * @throws ContabilidadSinIniciar, SolicitudDeImpresionInvalida, PeriodoSinCerrarParaImprimir, MesesYaImpresos,
   * PuenteDeAperturaSinCuadrar (P-4), FoliosHabilitadosInsuficientes (P-7).
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeLibro,
    opciones: { confirmaDiarioAntesDelCierre?: boolean } = {},
  ): Promise<ResultadoDeImpresionDto> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      const fechaDeInicio = await this.preparador.validar(solicitud);
      await this.reglas.exigir({ solicitud, fechaDeInicio, ...opciones });
      const libro = await this.preparador.armar(operador, solicitud);
      const asignados = await this.asignarFolios(operador, libro);
      return this.imprimir({ operador, libro, asignados, fechaDeInicio });
    });
  }

  private async asignarFolios(operador: Operador, libro: LibroPreparado): Promise<FoliosAsignados> {
    const folios = await this.dependencias.folios.bloquear(operador.empresaId, libro.solicitud.libro);
    exigirFoliosSuficientes(folios, libro.hojas.length);
    return { folios, primero: folios.ultimoFolio + 1, ultimo: folios.ultimoFolio + libro.hojas.length };
  }

  private async imprimir(contexto: {
    operador: Operador;
    libro: LibroPreparado;
    asignados: FoliosAsignados;
    fechaDeInicio: string;
  }): Promise<ResultadoDeImpresionDto> {
    const { operador, libro, asignados, fechaDeInicio } = contexto;
    const { impresiones, folios } = this.dependencias;
    const archivos = await this.guardarLosPdf(operador, libro, asignados);
    const impresion = await impresiones.agregar(operador.empresaId, {
      ...libro.solicitud,
      folioDesde: asignados.primero,
      folioHasta: asignados.ultimo,
      paginas: libro.hojas.length,
      ...archivos,
      versionDePlantilla: VERSION_DE_PLANTILLA,
      resolucionDeHabilitacion: asignados.folios.habilitacion?.resolucion ?? null,
      firmantes: libro.contenido.firmantes,
    });
    const avanzado = { ...asignados.folios, ultimoFolio: asignados.ultimo };
    await folios.guardar(operador.empresaId, avanzado);
    await this.dejarDefinitivos(libro.solicitud, { fechaDeInicio, impresionId: impresion.id });
    return { impresion: aImpresionDto(impresion), aviso: avisoDeFolios(avanzado) };
  }

  /** Cada mes cerrado del rango queda definitivo por esta impresión; los que ya lo eran no cambian. */
  private async dejarDefinitivos(
    solicitud: SolicitudDeLibro,
    datos: { fechaDeInicio: string; impresionId: string },
  ): Promise<void> {
    const { periodos } = this.dependencias;
    for (const clave of mesesDeLaSolicitud(solicitud, datos.fechaDeInicio)) {
      await periodos.bloquear(clave);
      await periodos.marcarDefinitivo(clave, datos.impresionId);
    }
  }

  /** Dibuja y guarda el PDF (y el anexo); las páginas que cuenta qpdf deben ser los folios que se gastan. */
  private async guardarLosPdf(
    operador: Operador,
    libro: LibroPreparado,
    asignados: FoliosAsignados,
  ): Promise<{ archivoId: string; anexoArchivoId: string | null }> {
    const { solicitud } = libro;
    const resolucion = asignados.folios.habilitacion?.resolucion ?? null;
    const sello = { tipo: 'folio', primerFolio: asignados.primero } as const;
    const nombre = `${solicitud.libro}-${solicitud.ejercicio}-folios-${asignados.primero}-${asignados.ultimo}`;
    const principal = await this.guardar(operador, {
      pdf: datosDelPdf(libro, { sello, resolucion }),
      nombre: `${nombre}.pdf`,
    });
    if (!libro.contenido.anexo) return { archivoId: principal, anexoArchivoId: null };
    const folios = `${asignados.primero} a ${asignados.ultimo} del ${NOMBRE_LEGAL_DEL_LIBRO[solicitud.libro]}`;
    const anexo = await this.guardar(operador, {
      pdf: datosDelPdf(libro, { sello: { tipo: 'anexo', folios }, resolucion, anexo: true }),
      nombre: `${nombre}-anexo.pdf`,
    });
    return { archivoId: principal, anexoArchivoId: anexo };
  }

  private async guardar(
    operador: Operador,
    datos: { pdf: Parameters<DependenciasDeImpresion['generador']['generar']>[0]; nombre: string },
  ): Promise<string> {
    const { generador, documentos } = this.dependencias;
    const contenido = await generador.generar(datos.pdf);
    const archivo = await documentos.guardar(operador, contenido, {
      nombre: datos.nombre,
      recursoDueno: RECURSO_DE_IMPRESIONES,
    });
    if (archivo.paginas !== null && archivo.paginas !== datos.pdf.hojas.length)
      throw new Error(`El PDF tiene ${archivo.paginas} páginas y se esperaban ${datos.pdf.hojas.length}.`);
    return archivo.id;
  }
}
