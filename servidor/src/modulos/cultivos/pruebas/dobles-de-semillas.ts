import type {
  ActivadoDeGanado,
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

const rastro = (recurso: ActivadoDeGanado['recurso'], registro: Catalogo): ActivadoDeGanado => ({
  recurso,
  registroId: registro.id.valor,
  nombre: registro.instantanea().nombre,
  anterior: registro.instantanea(),
});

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

  async activarDeGanado(nombres: NombresDeGanado): Promise<ActivadoDeGanado[]> {
    const deRubros = this.activar(this.rubros, nombres.rubros);
    const deLabores = this.activar(this.tiposDeLabor, nombres.tiposDeLabor);
    const deDestinos = this.activar(this.destinos, nombres.destinos);
    const susRubros = new Set(deLabores.map((tipo) => tipo.instantanea().rubroId));
    const conLabor = this.rubros.filter(
      (r) => susRubros.has(r.id.valor) && !r.instantanea().activo && !deRubros.includes(r),
    );
    this.rubros = this.rubros.map((r) => (deRubros.includes(r) || conLabor.includes(r) ? activado(r) : r));
    this.tiposDeLabor = this.tiposDeLabor.map((t) => (deLabores.includes(t) ? activado(t) : t));
    this.destinos = this.destinos.map((d) => (deDestinos.includes(d) ? activado(d) : d));
    return [
      ...[...deRubros, ...conLabor].map((r) => rastro('cultivos.rubros', r)),
      ...deLabores.map((t) => rastro('cultivos.tipos-de-labor', t)),
      ...deDestinos.map((d) => rastro('cultivos.destinos', d)),
    ];
  }

  async dejarAviso(destinos: readonly string[]) {
    this.aviso = [...destinos];
  }

  async tomarAviso() {
    return this.aviso.splice(0);
  }

  /** Los inactivos de esos nombres que la empresa no ha editado. */
  private activar<T extends Catalogo>(registros: T[], nombres: readonly string[]): T[] {
    return registros.filter((registro) => {
      const { nombre, activo } = registro.instantanea();
      return !activo && nombres.includes(nombre) && !this.editados.has(nombre);
    });
  }
}
