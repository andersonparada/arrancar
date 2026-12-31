import { Readable } from 'node:stream';
import type {
  DocumentoAbierto,
  DocumentoGuardado as ArchivoGuardado,
  DocumentoRevisado,
  DocumentosProtegidos,
} from '../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  DatosFiscalesParaIva,
  LectorDePoliticaDeAjustes,
  PoliticaDeAjuste,
} from '../aplicacion/puertos/entorno-de-ajustes.js';

export class FiscalFijo implements DatosFiscalesParaIva {
  constructor(public regimen: string | null = 'general') {}

  async regimenDeIvaEn(): Promise<string | null> {
    return this.regimen;
  }
}

export class PoliticaFija implements LectorDePoliticaDeAjustes {
  politica: PoliticaDeAjuste = {
    requiereAprobacion: true,
    aprobarLoPropio: false,
    destinoDelSobrante: 'otros_ingresos',
  };

  /** Si quien pregunta es el dueño nombrado y vigente. */
  esElDueno = false;

  async paraEmpresa(): Promise<PoliticaDeAjuste> {
    return this.politica;
  }

  async elDuenoPuedeSolo(): Promise<boolean> {
    return this.esElDueno;
  }
}

/** Los archivos de los soportes en memoria: `revisar` cuenta las revisiones (las veces que correría qpdf). */
export class SoportesEnMemoria implements DocumentosProtegidos {
  readonly guardados = new Map<string, { contenido: Buffer; recursoDueno: string }>();
  revisiones = 0;

  async revisar(_operador: Operador, contenido: Buffer): Promise<DocumentoRevisado> {
    this.revisiones += 1;
    return contenido as unknown as DocumentoRevisado;
  }

  async guardarRevisado(
    _operador: Operador,
    documento: DocumentoRevisado,
    opciones: { recursoDueno: string },
  ): Promise<ArchivoGuardado> {
    const contenido = documento as unknown as Buffer;
    const id = crypto.randomUUID();
    this.guardados.set(id, { contenido, recursoDueno: opciones.recursoDueno });
    return { id, tipoMime: 'application/pdf', sha256: `huella-${id}`, tamanoBytes: contenido.length, paginas: 1 };
  }

  guardar(): Promise<ArchivoGuardado> {
    throw new Error('Los soportes solo se guardan ya revisados.');
  }

  async abrir(archivoId: string, recursoDueno: string): Promise<DocumentoAbierto> {
    const archivo = this.guardados.get(archivoId);
    if (archivo?.recursoDueno !== recursoDueno) throw new RecursoNoEncontrado('El archivo');
    return {
      tipoMime: 'application/pdf',
      tamanoBytes: archivo.contenido.length,
      sha256: `huella-${archivoId}`,
      creadoEn: new Date(),
      contenido: Readable.from(archivo.contenido),
    };
  }

  async eliminar(archivoId: string): Promise<void> {
    this.guardados.delete(archivoId);
  }
}
