import type {
  CatalogoSembrado,
  NombresDeGanado,
  SemillasDeCultivos,
} from '../aplicacion/puertos/semillas-de-cultivos.js';
import type { Cultivo } from '../dominio/cultivo.js';
import type { Destino } from '../dominio/destino.js';
import type { Rubro } from '../dominio/rubro.js';
import type { TipoDeLabor } from '../dominio/tipo-de-labor.js';

type Catalogo = Rubro | TipoDeLabor | Destino;

/** Una copia del registro ya activo. */
function activado<T extends Catalogo>(registro: T): T {
  const copia = Object.create(Object.getPrototypeOf(registro)) as T;
  return Object.assign(copia, registro, { propiedades: { ...registro.instantanea(), activo: true } });
}

/** Guarda en memoria lo sembrado, para revisar qué se agregó y cuántas veces. */
export class SemillasEnMemoria implements SemillasDeCultivos {
  rubros: Rubro[] = [];
  tiposDeLabor: TipoDeLabor[] = [];
  destinos: Destino[] = [];
  cultivos: Cultivo[] = [];
  siembras = 0;

  /** Los nombres que la empresa ya editó: la activación por Ganadería no los toca. */
  editados = new Set<string>();
  private reclamados = new Set<CatalogoSembrado>();
  private aviso: string[] = [];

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

  async activarDeGanado(nombres: NombresDeGanado) {
    this.rubros = this.activar(this.rubros, nombres.rubros);
    this.tiposDeLabor = this.activar(this.tiposDeLabor, nombres.tiposDeLabor);
    const antes = this.destinos;
    this.destinos = this.activar(this.destinos, nombres.destinos);
    return this.destinos.filter((d, i) => d !== antes[i]).map((d) => d.instantanea().nombre);
  }

  async dejarAviso(destinos: readonly string[]) {
    this.aviso = [...destinos];
  }

  async tomarAviso() {
    return this.aviso.splice(0);
  }

  private activar<T extends Catalogo>(registros: T[], nombres: readonly string[]): T[] {
    return registros.map((registro) => {
      const { nombre, activo } = registro.instantanea();
      if (activo || !nombres.includes(nombre) || this.editados.has(nombre)) return registro;
      return activado(registro);
    });
  }
}
