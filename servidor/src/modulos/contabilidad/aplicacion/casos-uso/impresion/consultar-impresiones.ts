import type { DocumentoAbierto } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeLibrosAtrasados } from '../../../dominio/impresion/atraso-de-libros.js';
import { ImpresionNoEncontrada } from '../../errores-de-impresion.js';
import type { Libro } from '../../../dominio/impresion/libros.js';
import {
  aFoliosDto,
  aImpresionDto,
  foliosDeTodosLosLibros,
  type FoliosDto,
  type ListaDeImpresionesDto,
} from '../../dto/impresion.dto.js';
import { RECURSO_DE_IMPRESIONES, type DependenciasDeImpresion } from './dependencias-de-impresion.js';

type Dependencias = Pick<
  DependenciasDeImpresion,
  'unidadDeTrabajo' | 'inicios' | 'impresiones' | 'folios' | 'reloj' | 'documentos'
>;

/** Las impresiones, los folios de cada libro y los avisos de la empresa (`impresiones.ver`). */
export class ListarImpresiones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<ListaDeImpresionesDto> {
    const { unidadDeTrabajo, impresiones, folios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      impresiones: (await impresiones.listar()).map(aImpresionDto),
      folios: foliosDeTodosLosLibros(await folios.listar()),
      avisos: await this.avisos(operador),
    }));
  }

  /** Libros atrasados (P-5, solo aviso): sin contabilidad iniciada no hay nada que avisar. */
  private async avisos(operador: Operador): Promise<string[]> {
    const { inicios, impresiones, reloj } = this.dependencias;
    const inicio = await inicios.obtener('compartido');
    if (!inicio) return [];
    const aviso = avisoDeLibrosAtrasados({
      impresos: (await impresiones.listar()).filter((i) => i.libro === 'diario' && i.anuladaEn === null),
      fechaDeInicio: inicio.fecha,
      hoy: await reloj.hoy(operador),
    });
    return aviso ? [aviso] : [];
  }
}

/** Los folios de un libro: el siguiente, la habilitación y cuántos quedan (`impresiones.ver`). */
export class ObtenerFolios {
  constructor(private readonly dependencias: Pick<Dependencias, 'unidadDeTrabajo' | 'folios'>) {}

  ejecutar(operador: Operador, libro: Libro): Promise<FoliosDto> {
    const { unidadDeTrabajo, folios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardados = await folios.listar();
      return aFoliosDto(guardados.find((f) => f.libro === libro) ?? { libro, ultimoFolio: 0, habilitacion: null });
    });
  }
}

export type ParteDeLaImpresion = 'pdf' | 'anexo' | 'constancia';

export interface DocumentoDeImpresion extends DocumentoAbierto {
  nombre: string;
}

/** Abre el PDF de una impresión, su anexo o su constancia de anulación (`impresiones.ver`); nunca por `/archivos`. */
export class AbrirDocumentoDeImpresion {
  constructor(private readonly dependencias: Pick<Dependencias, 'unidadDeTrabajo' | 'impresiones' | 'documentos'>) {}

  /** @throws ImpresionNoEncontrada si no existe o no tiene esa parte. */
  ejecutar(operador: Operador, datos: { id: string; parte: ParteDeLaImpresion }): Promise<DocumentoDeImpresion> {
    const { unidadDeTrabajo, impresiones, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const impresion = await impresiones.buscar(datos.id);
      const archivoId = impresion && archivoDe(impresion, datos.parte);
      if (!impresion || !archivoId) throw new ImpresionNoEncontrada();
      const nombre = `${impresion.libro}-${impresion.ejercicio}-folios-${impresion.folioDesde}-${impresion.folioHasta}`;
      return { ...(await documentos.abrir(archivoId, RECURSO_DE_IMPRESIONES)), nombre: `${nombre}-${datos.parte}.pdf` };
    });
  }
}

function archivoDe(
  impresion: { archivoId: string; anexoArchivoId: string | null; constanciaArchivoId: string | null },
  parte: ParteDeLaImpresion,
): string | null {
  if (parte === 'pdf') return impresion.archivoId;
  return parte === 'anexo' ? impresion.anexoArchivoId : impresion.constanciaArchivoId;
}
