import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FolioMenorQueLoImpreso } from '../../../dominio/impresion/errores-de-impresion.js';
import {
  exigirUltimoFolioDentro,
  habilitacionValida,
  type Habilitacion,
} from '../../../dominio/impresion/habilitacion-de-folios.js';
import type { Libro } from '../../../dominio/impresion/libros.js';
import { aFoliosDto, type FoliosDto } from '../../dto/impresion.dto.js';
import type { FoliosDelLibro } from '../../puertos/puertos-de-impresion.js';
import { RECURSO_DE_FOLIOS, type DependenciasDeImpresion } from './dependencias-de-impresion.js';

export interface SolicitudDeHabilitacion {
  /** Nula quita la habilitación registrada: entonces no se revisa el rango. */
  habilitacion: Habilitacion | null;
  /** Por omisión se conserva el actual si cabe en la habilitación nueva, y si no, el anterior a su primer folio. */
  ultimoFolio?: number | undefined;
}

/** El último folio de una habilitación nueva: el pedido, el actual si cabe o el anterior a su primer folio. */
function ultimoFolioPara(datos: { pedido: number | undefined; actual: number; habilitacion: Habilitacion | null }) {
  const { pedido, actual, habilitacion } = datos;
  if (pedido !== undefined) return pedido;
  if (!habilitacion) return actual;
  const cabe = actual >= habilitacion.folioDesde - 1 && actual <= habilitacion.folioHasta;
  return cabe ? actual : habilitacion.folioDesde - 1;
}

const mismaHabilitacion = (a: Habilitacion | null, b: Habilitacion | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.resolucion === b.resolucion &&
    a.folioDesde === b.folioDesde &&
    a.folioHasta === b.folioHasta);

const mismosFolios = (a: FoliosDelLibro, b: FoliosDelLibro) =>
  a.ultimoFolio === b.ultimoFolio && mismaHabilitacion(a.habilitacion, b.habilitacion);

/**
 * Registra la habilitación de folios de un libro (`impresiones.imprimir`): la resolución de la SAT y el rango habilitado,
 * y si hace falta el último folio usado. Reemplaza la anterior, que queda en la auditoría (permanente). El último folio
 * nunca queda por debajo del mayor que el libro ya imprimió.
 */
export class GuardarHabilitacion {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeImpresion,
      'unidadDeTrabajo' | 'folios' | 'impresiones' | 'auditoria'
    >,
  ) {}

  /** @throws HabilitacionInvalida, FolioMenorQueLoImpreso */
  ejecutar(operador: Operador, libro: Libro, solicitud: SolicitudDeHabilitacion): Promise<FoliosDto> {
    const { unidadDeTrabajo, folios, impresiones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const habilitacion = solicitud.habilitacion && habilitacionValida(solicitud.habilitacion);
      const anterior = await folios.bloquear(operador.empresaId, libro);
      const ultimoFolio = ultimoFolioPara({
        pedido: solicitud.ultimoFolio,
        actual: anterior.ultimoFolio,
        habilitacion,
      });
      if (habilitacion) exigirUltimoFolioDentro(habilitacion, ultimoFolio);
      const impreso = await impresiones.mayorFolioImpreso(libro);
      if (ultimoFolio < impreso) throw new FolioMenorQueLoImpreso(impreso);
      const nuevo: FoliosDelLibro = { libro, ultimoFolio, habilitacion };
      await folios.guardar(operador.empresaId, nuevo);
      await this.auditar(operador, anterior, nuevo);
      return aFoliosDto(nuevo);
    });
  }

  /** Solo deja rastro si había algo que se pierde: una habilitación o folios ya usados. */
  private async auditar(operador: Operador, anterior: FoliosDelLibro, nuevo: FoliosDelLibro): Promise<void> {
    const vacio = anterior.habilitacion === null && anterior.ultimoFolio === 0;
    if (vacio || mismosFolios(anterior, nuevo)) return;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_FOLIOS,
      registroId: `${operador.empresaId}:${anterior.libro}`,
      accion: 'corregir',
      anterior,
    });
  }
}
