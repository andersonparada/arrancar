import type { CatalogoSembrado, SemillasDeCultivos } from '../aplicacion/puertos/semillas-de-cultivos.js';
import type { Cultivo } from '../dominio/cultivo.js';
import type { Destino } from '../dominio/destino.js';
import type { Rubro } from '../dominio/rubro.js';
import type { TipoDeLabor } from '../dominio/tipo-de-labor.js';

/** Guarda en memoria lo sembrado, para revisar qué se agregó y cuántas veces. */
export class SemillasEnMemoria implements SemillasDeCultivos {
  rubros: Rubro[] = [];
  tiposDeLabor: TipoDeLabor[] = [];
  destinos: Destino[] = [];
  cultivos: Cultivo[] = [];
  siembras = 0;

  private reclamados = new Set<CatalogoSembrado>();

  async reclamar(catalogo: CatalogoSembrado) {
    if (this.reclamados.has(catalogo)) return false;
    this.reclamados.add(catalogo);
    return true;
  }

  async sembrarRubros(rubros: readonly Rubro[], tipos: readonly TipoDeLabor[]) {
    this.siembras++;
    this.rubros = [...rubros];
    this.tiposDeLabor = [...tipos];
  }

  async sembrarDestinos(destinos: readonly Destino[]) {
    this.siembras++;
    this.destinos = [...destinos];
  }

  async sembrarCultivos(cultivos: readonly Cultivo[]) {
    this.siembras++;
    this.cultivos = [...cultivos];
  }
}
