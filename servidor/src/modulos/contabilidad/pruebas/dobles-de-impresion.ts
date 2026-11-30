import { Readable } from 'node:stream';
import type {
  DocumentoAbierto,
  DocumentoGuardado,
  DocumentosProtegidos,
} from '../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { EstadosParaImprimir } from '../aplicacion/casos-uso/impresion/documento-de-estados.js';
import type { LibroDeInventariosDto } from '../aplicacion/dto/estados.dto.js';
import type { MayorDeCuentaDto, PartidaDelDiarioDto } from '../aplicacion/dto/reporte.dto.js';
import type {
  DatosDeAnulacion,
  DatosDelPdfDeLibro,
  FoliosDelLibro,
  GeneradorDePdfDeLibros,
  IdentidadDeLaEmpresa,
  Impresion,
  ImpresionNueva,
  LectorDeLibros,
  RepositorioDeFolios,
  RepositorioDeImpresiones,
  SaldoDeLaPuente,
} from '../aplicacion/puertos/puertos-de-impresion.js';
import type { Libro } from '../dominio/impresion/libros.js';
import type { ClaveDePeriodo } from '../dominio/periodo.js';

/** Los folios de una empresa, en memoria; vacíos hasta que se bloquean por primera vez. */
export class FoliosEnMemoria implements RepositorioDeFolios {
  readonly filas = new Map<Libro, FoliosDelLibro>();

  async bloquear(_empresaId: string, libro: Libro): Promise<FoliosDelLibro> {
    const fila = this.filas.get(libro) ?? { libro, ultimoFolio: 0, habilitacion: null };
    this.filas.set(libro, fila);
    return fila;
  }

  async listar(): Promise<FoliosDelLibro[]> {
    return [...this.filas.values()];
  }

  async guardar(_empresaId: string, folios: FoliosDelLibro): Promise<void> {
    this.filas.set(folios.libro, folios);
  }
}

/** Las impresiones de una empresa, en memoria. */
export class ImpresionesEnMemoria implements RepositorioDeImpresiones {
  readonly filas: Impresion[] = [];

  async agregar(_empresaId: string, nueva: ImpresionNueva): Promise<Impresion> {
    const impresion: Impresion = {
      ...nueva,
      id: crypto.randomUUID(),
      constanciaArchivoId: null,
      anuladaEn: null,
      anuladaPor: null,
      motivo: null,
      creadoEn: new Date('2026-09-29T12:00:00Z'),
      creadoPor: null,
    };
    this.filas.push(impresion);
    return impresion;
  }

  async buscar(id: string): Promise<Impresion | null> {
    return this.filas.find((fila) => fila.id === id) ?? null;
  }

  buscarParaAnular(id: string): Promise<Impresion | null> {
    return this.buscar(id);
  }

  async listar(): Promise<Impresion[]> {
    return [...this.filas].reverse();
  }

  async vigenteQueSeCruza(datos: { libro: Libro; ejercicio: number; desdeMes: number; hastaMes: number }) {
    return (
      this.filas.find(
        (f) =>
          f.libro === datos.libro &&
          f.ejercicio === datos.ejercicio &&
          f.anuladaEn === null &&
          f.desdeMes <= datos.hastaMes &&
          f.hastaMes >= datos.desdeMes,
      ) ?? null
    );
  }

  async mayorFolioImpreso(libro: Libro): Promise<number> {
    return Math.max(0, ...this.filas.filter((f) => f.libro === libro).map((f) => f.folioHasta));
  }

  async marcarAnulada(id: string, datos: DatosDeAnulacion): Promise<void> {
    const indice = this.filas.findIndex((fila) => fila.id === id);
    this.filas[indice] = { ...this.filas[indice]!, ...datos };
  }

  async ultimoMesDelDiario(): Promise<ClaveDePeriodo | null> {
    const diarios = this.filas
      .filter((f) => f.libro === 'diario' && f.anuladaEn === null)
      .sort((a, b) => b.ejercicio - a.ejercicio || b.hastaMes - a.hastaMes);
    return diarios[0] ? { ejercicio: diarios[0].ejercicio, mes: diarios[0].hastaMes } : null;
  }
}

/** Lo que dicen las partidas, las cuentas y los estados: lo fija cada prueba. */
export class LectorDeLibrosFijo implements LectorDeLibros {
  partidas: PartidaDelDiarioDto[] = [];
  cuentasDelMayor: MayorDeCuentaDto[] = [];
  inventario: LibroDeInventariosDto = inventarioDeEjemplo();
  estadosDeEjemplo: EstadosParaImprimir | null = null;

  async diario(): Promise<PartidaDelDiarioDto[]> {
    return this.partidas;
  }

  async mayor(): Promise<MayorDeCuentaDto[]> {
    return this.cuentasDelMayor;
  }

  async inventarios(): Promise<LibroDeInventariosDto> {
    return this.inventario;
  }

  async estados(): Promise<EstadosParaImprimir> {
    if (!this.estadosDeEjemplo) throw new Error('La prueba no fijó los estados.');
    return this.estadosDeEjemplo;
  }
}

/** Un Libro de Inventarios mínimo con sus firmantes. */
export function inventarioDeEjemplo(): LibroDeInventariosDto {
  return {
    ejercicio: 2026,
    marco: 'niif_pymes',
    edicion: '2015',
    rotulo: 'Preparados conforme a la NIIF para las Pymes (IASB), edición 2015',
    firmantes: { representante: 'Ana Pérez', contador: 'Luis Gómez', registroDelContador: '1234' },
    fechaDeInicio: '2026-01-01',
    inventarioInicial: null,
    balanceDetallado: {
      fecha: '2026-12-31',
      cuadra: true,
      grupos: [
        {
          clave: 'activo',
          nombre: 'Activo',
          total: '100.00',
          lineas: [{ cuentaId: 'c1', codigo: '1.1.01', nombre: 'Caja', rubro: 'efectivo', importe: '100.00' }],
        },
      ],
    },
  };
}

/** Un generador que no dibuja: devuelve un buffer que dice cuántas hojas lleva, y guarda lo que le pidieron. */
export class GeneradorDePdfFalso implements GeneradorDePdfDeLibros {
  readonly pedidos: DatosDelPdfDeLibro[] = [];

  async generar(datos: DatosDelPdfDeLibro): Promise<Buffer> {
    this.pedidos.push(datos);
    return Buffer.from(JSON.stringify({ hojas: datos.hojas.length }));
  }
}

/** Documentos en memoria que guardan sin revisar y cuentan las hojas que dijo el generador falso. */
export class DocumentosDePdfEnMemoria implements DocumentosProtegidos {
  readonly guardados = new Map<string, { contenido: Buffer; recursoDueno: string; nombre: string | null }>();

  async revisar(): Promise<never> {
    throw new Error('Las impresiones se guardan con `guardar`.');
  }

  async guardarRevisado(): Promise<never> {
    throw new Error('Las impresiones se guardan con `guardar`.');
  }

  async guardar(
    _operador: Operador,
    contenido: Buffer,
    opciones: { nombre: string | null; recursoDueno: string },
  ): Promise<DocumentoGuardado> {
    const id = crypto.randomUUID();
    this.guardados.set(id, { contenido, recursoDueno: opciones.recursoDueno, nombre: opciones.nombre });
    const { hojas } = JSON.parse(contenido.toString()) as { hojas: number };
    return { id, tipoMime: 'application/pdf', sha256: `huella-${id}`, tamanoBytes: contenido.length, paginas: hojas };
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

  async eliminar(): Promise<void> {}
}

export class IdentidadFija implements IdentidadDeLaEmpresa {
  async datos() {
    return { nombre: 'Rancho Ñandú, S. A.', nit: '1234567' };
  }
}

/** La puente de apertura con el saldo que la prueba le ponga. */
export class PuenteFija implements SaldoDeLaPuente {
  saldo = 0;

  async alCorte(): Promise<number> {
    return this.saldo;
  }
}
