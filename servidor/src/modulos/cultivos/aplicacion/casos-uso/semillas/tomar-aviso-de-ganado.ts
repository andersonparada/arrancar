import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisoDeDestinosActivados } from '../../../dominio/catalogos-iniciales.js';
import type { SemillasDeCultivos, SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';

export interface DependenciasDelAvisoDeGanado {
  unidadDeTrabajo: UnidadDeTrabajo;
  siembra: SiembraDeCatalogos;
  semillas: SemillasDeCultivos;
}

/**
 * La línea «Se activaron los destinos…» tras encender Ganadería: se entrega una sola vez por empresa. Primero siembra,
 * así que también activa lo que falte si nadie ha abierto un catálogo desde que se encendió el módulo.
 */
export class TomarAvisoDeGanado {
  constructor(private readonly dependencias: DependenciasDelAvisoDeGanado) {}

  ejecutar(operador: Operador): Promise<{ aviso: string | null }> {
    const { unidadDeTrabajo, siembra, semillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await siembra.ejecutar(operador);
      return { aviso: avisoDeDestinosActivados(await semillas.tomarAviso()) };
    });
  }
}
