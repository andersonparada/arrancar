import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EnlacesDeConceptos } from '../../puertos/enlaces-de-conceptos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  enlaces: EnlacesDeConceptos;
}

/** De los conceptos de Bancos, cuáles caen (por su enlace o por el general) en una cuenta que pide tercero. Solo lee. */
export class ResponderConceptosQuePidenTercero {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { conceptoIds }: { conceptoIds: string[] }): Promise<{ conceptoIds: string[] }> {
    const { unidadDeTrabajo, enlaces } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pide = new Map((await enlaces.listar()).map(({ llave, pideTercero }) => [llave, pideTercero]));
      return { conceptoIds: conceptoIds.filter((id) => pide.get(id) ?? pide.get(null) ?? false) };
    });
  }
}
