import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { DocumentosProtegidos } from '../../core/compartido/aplicacion/documentos-protegidos.js';
import type {
  EmisionDelLibro,
  EmisionNueva,
  RepositorioDeEmisiones,
  RepositorioDeFoliacion,
} from '../aplicacion/puertos/emisiones-del-libro.js';
import type {
  ConsultasDelLibro,
  DatosDelPdfDelLibro,
  GeneradorDePdfDelLibro,
  IdentidadDeLaEmpresa,
} from '../aplicacion/puertos/puertos-del-libro.js';
import type { DocumentoDelLibro } from '../dominio/libro/documento-del-libro.js';

let consecutivo = 0;

/** Una factura de Q1,120.00 con IVA (centavos); `cambios` la ajusta. */
export const documentoDelLibro = (cambios: Partial<DocumentoDelLibro> = {}): DocumentoDelLibro => {
  consecutivo += 1;
  return {
    id: `documento-${consecutivo}`,
    tipo: 'factura',
    tipoDte: 'FACT',
    fechaEmision: '2026-11-10',
    serie: 'A',
    numero: String(consecutivo),
    nitDelReceptor: '576937K',
    nombreDelReceptor: 'Cliente de prueba',
    regimenIvaDeLaEmpresa: 'general',
    estado: 'vigente',
    causaDeAnulacion: null,
    total: 112_000,
    gravadoBienes: 100_000,
    gravadoServicios: 0,
    exento: 0,
    exportacion: 0,
    iva: 12_000,
    otrosImpuestos: 0,
    documentoQueModifica: null,
    ...cambios,
  };
};

export class ConsultasDelLibroEnMemoria implements ConsultasDelLibro {
  documentos: DocumentoDelLibro[] = [];
  ventasDelAnio = 0;
  retencionesDeIva = 0;

  async facturasDeOtroMes() {
    return [];
  }

  async documentosDelPeriodo() {
    return this.documentos;
  }

  async ventasDelAnioHasta() {
    return this.ventasDelAnio;
  }

  porPedir = { documentos: 0, montoCentavos: 0 };

  async constanciasPorPedir() {
    return this.porPedir;
  }

  async retencionesDeIvaConConstancia() {
    return this.retencionesDeIva;
  }
}

export class IdentidadEnMemoria implements IdentidadDeLaEmpresa {
  async datos() {
    return { nombre: 'Empresa de prueba', nit: '1234567' };
  }
}

export class EmisionesEnMemoria implements RepositorioDeEmisiones {
  readonly guardadas: EmisionDelLibro[] = [];

  async agregar(_empresaId: string, emision: EmisionNueva) {
    const nueva = { ...emision, id: `emision-${this.guardadas.length + 1}`, creadoEn: new Date() };
    this.guardadas.unshift(nueva);
    return nueva;
  }

  async buscar(id: string) {
    return this.guardadas.find((e) => e.id === id) ?? null;
  }

  async listar(periodo: string | null) {
    return this.guardadas.filter((e) => periodo === null || e.periodo === periodo);
  }

  async buscarIgual(periodo: string, huella: string, version: number) {
    return (
      this.guardadas.find(
        (e) => e.periodo === periodo && e.huellaDeDatos === huella && e.versionDePlantilla === version,
      ) ?? null
    );
  }

  async hayDelPeriodo(periodo: string) {
    return this.guardadas.some((e) => e.periodo === periodo);
  }

  async mayorFolioEmitido() {
    return Math.max(0, ...this.guardadas.map((e) => e.folioHasta));
  }
}

export class FoliacionEnMemoria implements RepositorioDeFoliacion {
  constructor(public ultimo = 0) {}

  async ultimoFolio() {
    return this.ultimo;
  }

  async bloquear() {
    return this.ultimo;
  }

  async fijarUltimoFolio(_empresaId: string, ultimoFolio: number) {
    this.ultimo = ultimoFolio;
  }
}

/** Un PDF falso: guarda lo que se le pidió dibujar y devuelve unos bytes cualquiera. */
export class GeneradorDePdfEnMemoria implements GeneradorDePdfDelLibro {
  readonly pedidos: DatosDelPdfDelLibro[] = [];

  async generar(datos: DatosDelPdfDelLibro) {
    this.pedidos.push(datos);
    return Buffer.from('%PDF-falso');
  }
}

/** Guarda los PDF en memoria y dice que tienen las páginas que se esperaban (o las que se le indiquen). */
export class DocumentosEnMemoria {
  readonly guardados: Array<{ nombre: string | null; recursoDueno: string }> = [];
  paginas: number | null = null;

  asProtegidos(generador: GeneradorDePdfEnMemoria): DocumentosProtegidos {
    return {
      guardar: async (
        _operador: Operador,
        _contenido: Buffer,
        opciones: { nombre: string | null; recursoDueno: string },
      ) => {
        this.guardados.push(opciones);
        const paginas = this.paginas ?? generador.pedidos.at(-1)?.libro.hojas ?? null;
        return {
          id: `archivo-${this.guardados.length}`,
          tipoMime: 'application/pdf',
          sha256: 'x',
          tamanoBytes: 1,
          paginas,
        };
      },
    } as unknown as DocumentosProtegidos;
  }
}
