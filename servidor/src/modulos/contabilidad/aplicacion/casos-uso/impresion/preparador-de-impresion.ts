import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { paginarDocumento, type HojaImpresa } from '../../../dominio/impresion/documento-impreso.js';
import { NOMBRE_LEGAL_DEL_LIBRO, type SolicitudDeLibro } from '../../../dominio/impresion/libros.js';
import { exigirSolicitudValida } from '../../../dominio/impresion/solicitud-de-libro.js';
import type { DatosDelPdfDeLibro, SelloDelPdf } from '../../puertos/puertos-de-impresion.js';
import { ArmadorDeLibro, type ContenidoDelLibro } from './armador-de-libro.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';

/** Un libro listo para dibujar: su contenido, repartido en hojas (cada una gasta un folio), y a nombre de quién va. */
export interface LibroPreparado {
  solicitud: SolicitudDeLibro;
  contenido: ContenidoDelLibro;
  hojas: HojaImpresa[];
  empresa: { nombre: string; nit: string | null };
}

/** Lo que cambia entre una copia, una impresión con folios y el anexo del Diario resumido. */
export interface AcabadoDelPdf {
  sello: SelloDelPdf;
  resolucion?: string | null;
  leyenda?: string | null;
}

/** Valida lo que pidió el usuario y arma las hojas del libro; lo comparten la copia y la impresión definitiva. */
export class PreparadorDeImpresion {
  private readonly armador: ArmadorDeLibro;

  constructor(private readonly dependencias: Pick<DependenciasDeImpresion, 'inicios' | 'lector' | 'identidad'>) {
    this.armador = new ArmadorDeLibro(dependencias.lector);
  }

  /** La fecha de inicio de la contabilidad. @throws ContabilidadSinIniciar, SolicitudDeImpresionInvalida */
  async validar(solicitud: SolicitudDeLibro): Promise<string> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    exigirSolicitudValida(solicitud, inicio.fecha);
    return inicio.fecha;
  }

  async armar(operador: Operador, solicitud: SolicitudDeLibro): Promise<LibroPreparado> {
    const contenido = await this.armador.armar(operador, solicitud);
    const empresa = await this.dependencias.identidad.datos(operador);
    return { solicitud, contenido, hojas: paginarDocumento(contenido.documento), empresa };
  }
}

/** Los datos del PDF del libro preparado (o de su anexo) con el acabado que le toca. */
export function datosDelPdf(libro: LibroPreparado, acabado: AcabadoDelPdf & { anexo?: boolean }): DatosDelPdfDeLibro {
  const documento = acabado.anexo ? libro.contenido.anexo! : libro.contenido.documento;
  const nombre = NOMBRE_LEGAL_DEL_LIBRO[libro.solicitud.libro];
  return {
    empresa: libro.empresa,
    titulo: acabado.anexo ? `${nombre} — anexo: auxiliar de detalle` : nombre,
    subtitulos: documento.subtitulos,
    hojas: acabado.anexo ? paginarDocumento(documento) : libro.hojas,
    sello: acabado.sello,
    resolucion: acabado.resolucion ?? null,
    leyenda: acabado.leyenda ?? null,
  };
}
