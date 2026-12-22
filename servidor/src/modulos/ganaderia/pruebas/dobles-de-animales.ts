import { PermisosFijos } from './dobles-de-leche.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { RevisorDelCierre } from '../aplicacion/casos-uso/cierre/revisor-del-cierre.js';
import { CierresEnMemoria } from './dobles-de-cierre.js';
import { PesosRecientesEnMemoria } from './dobles-de-pesos-recientes.js';
import type { DependenciasDeAnimales } from '../aplicacion/casos-uso/animales/dependencias-de-animales.js';
import type { AnimalDto, FichaDeAnimalDto } from '../aplicacion/dto/animal.dto.js';
import type { CategoriaDelAnimalDto, PropiedadDelAnimalDto } from '../aplicacion/dto/historiales-del-animal.dto.js';
import type { ConsultasAnimales } from '../aplicacion/puertos/consultas-animales.js';
import type {
  HistorialesDelAnimal,
  NuevaCategoria,
  NuevaPropiedad,
} from '../aplicacion/puertos/historiales-del-animal.js';
import type { EnlacesDelAnimal, RepositorioAnimales } from '../aplicacion/puertos/repositorio-animales.js';
import type { Animal, AnimalId } from '../dominio/animal.js';
import { LotesEnMemoria, PertenenciasEnMemoria } from './dobles-de-lotes.js';
import { ConfiguracionDeGanaderiaFija } from './dobles-de-ganaderia.js';
import { PesajesEnMemoria } from './dobles-de-pesajes.js';
import { PartosEnMemoria } from './dobles-de-reproduccion.js';

/** Los animales de la prueba, en un mapa; el arete se busca como en el hato. */
export class AnimalesEnMemoria implements RepositorioAnimales {
  readonly animales = new Map<string, Animal>();

  async buscar(id: AnimalId): Promise<Animal | null> {
    return this.animales.get(id.valor) ?? null;
  }

  async buscarEnHatoPorArete(arete: string): Promise<Animal | null> {
    return [...this.animales.values()].find((animal) => animal.instantanea().arete === arete) ?? null;
  }

  /** Las crías de cada parto, para que el doble de partos las encuentre. */
  readonly criasPorParto = new Map<string, string[]>();

  readonly comprasPorAnimal = new Map<string, string>();

  async compraDe(id: AnimalId): Promise<string | null> {
    return this.comprasPorAnimal.get(id.valor) ?? null;
  }

  async agregar(animal: Animal, enlaces: EnlacesDelAnimal = {}): Promise<void> {
    this.animales.set(animal.id.valor, animal);
    if (enlaces.compraId) this.comprasPorAnimal.set(animal.id.valor, enlaces.compraId);
    if (enlaces.partoId)
      this.criasPorParto.set(enlaces.partoId, [...(this.criasPorParto.get(enlaces.partoId) ?? []), animal.id.valor]);
  }

  async guardar(animal: Animal): Promise<void> {
    this.animales.set(animal.id.valor, animal);
  }

  async eliminar(animal: Animal): Promise<void> {
    this.animales.delete(animal.id.valor);
  }

  async tieneDescendientes(): Promise<boolean> {
    return false;
  }
}

/** Los historiales de la prueba: lo suficiente para comprobar qué se abrió y qué se cerró. */
export class HistorialesEnMemoria implements HistorialesDelAnimal {
  readonly categorias: (NuevaCategoria & { hasta: string | null })[] = [];
  readonly propiedades: (NuevaPropiedad & { hasta: string | null })[] = [];
  readonly ubicaciones: string[] = [];
  readonly fierros: string[] = [];
  readonly cambiosDeIdentificacion: string[] = [];

  async categoriaVigente(): Promise<CategoriaDelAnimalDto | null> {
    return (this.categorias.find((c) => c.hasta === null) as unknown as CategoriaDelAnimalDto) ?? null;
  }

  async abrirCategoria(_animalId: string, datos: NuevaCategoria): Promise<void> {
    this.categorias.push({ ...datos, hasta: null });
  }

  async cerrarCategoriaVigente(_animalId: string, hasta: string): Promise<void> {
    const vigente = this.categorias.find((c) => c.hasta === null);
    if (vigente) vigente.hasta = hasta;
  }

  async corregirCategoriaVigente(): Promise<void> {}

  async alinearAlta(): Promise<void> {}

  async abrirUbicacion(animalId: string): Promise<void> {
    this.ubicaciones.push(animalId);
  }

  async propiedadVigente(): Promise<PropiedadDelAnimalDto | null> {
    return (this.propiedades.find((p) => p.hasta === null) as unknown as PropiedadDelAnimalDto) ?? null;
  }

  async abrirPropiedad(_animalId: string, datos: NuevaPropiedad): Promise<void> {
    this.propiedades.push({ ...datos, hasta: null });
  }

  async cerrarPropiedadVigente(_animalId: string, hasta: string): Promise<void> {
    const vigente = this.propiedades.find((p) => p.hasta === null);
    if (vigente) vigente.hasta = hasta;
  }

  async agregarFierro(animalId: string): Promise<void> {
    this.fierros.push(animalId);
  }

  async agregarCambioDeIdentificacion(animalId: string): Promise<void> {
    this.cambiosDeIdentificacion.push(animalId);
  }

  async tieneHistoriaPosteriorAlAlta(): Promise<boolean> {
    return this.categorias.length > 1 || this.cambiosDeIdentificacion.length > 0;
  }
}

/** Las lecturas de la prueba: devuelven lo que el repositorio guardó, sin historiales. */
class ConsultasEnMemoria implements ConsultasAnimales {
  constructor(private readonly repositorio: AnimalesEnMemoria) {}

  async listar(): Promise<AnimalDto[]> {
    return [...this.repositorio.animales.values()].map((animal) => this.dto(animal));
  }

  async cabezasPorCategoria(): Promise<[]> {
    return [];
  }

  async obtener(animalId: string): Promise<AnimalDto> {
    const animal = this.repositorio.animales.get(animalId);
    if (!animal) throw new RecursoNoEncontrado('El animal');
    return this.dto(animal);
  }

  async ficha(animalId: string): Promise<FichaDeAnimalDto> {
    const base = await this.obtener(animalId);
    return { ...base, categorias: [], ubicaciones: [], propiedades: [], fierros: [], cambiosDeIdentificacion: [] };
  }

  async fierrosMasRecientes(): Promise<Record<string, string>> {
    return {};
  }

  async animalesAnterioresConDiio(): Promise<[]> {
    return [];
  }

  private dto(animal: Animal): AnimalDto {
    return { ...animal.instantanea(), id: animal.id.valor } as unknown as AnimalDto;
  }
}

/** Parcelas ficticias: todo potrero es de la finca de prueba, está activo y se usa para pastoreo. */
const PARCELAS_DE_PRUEBA = {
  potreroEnFecha: async () => ({
    localidadId: 'finca',
    nombre: 'P1',
    activa: true,
    superficieUtilM2: null,
    uso: 'pastoreo',
  }),
};

/** Fincas, terceros, razas y fierros ficticios: todo existe y nada se lista. */
const REFERENCIAS_DE_PRUEBA = {
  localidades: { exigir: async () => {}, listar: async () => [] },
  terceros: { nombreDe: async () => 'Tercero de prueba' },
  razas: { obtener: async () => ({ especie: 'bovino' }), listar: async () => [] } as never,
  fierros: { obtener: async () => ({}), listar: async () => [] } as never,
  parcelas: PARCELAS_DE_PRUEBA,
};

const FIJOS_DE_PRUEBA = () => ({
  reloj: new RelojFijo(),
  configuracion: new ConfiguracionDeGanaderiaFija(),
  pesos: new PesosRecientesEnMemoria(),
  permisos: new PermisosFijos(['ganaderia.pesajes.ver']),
});

/** Todo lo que usan los casos de uso de animales, en memoria; el que quiera cambiar algo lo pisa al armar. */
export function dependenciasDeAnimalesEnMemoria(cambios: Partial<DependenciasDeAnimales> = {}) {
  const repositorio = new AnimalesEnMemoria();
  const pertenencias = new PertenenciasEnMemoria();
  const aparte = {
    historiales: new HistorialesEnMemoria(),
    lotes: new LotesEnMemoria(pertenencias),
    pertenencias,
    pesajes: new PesajesEnMemoria(),
    cierres: new CierresEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    publicadorDeEventos: new PublicadorEventosEnMemoria(),
  };
  const dependencias: DependenciasDeAnimales = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio,
    consultas: new ConsultasEnMemoria(repositorio),
    ...FIJOS_DE_PRUEBA(),
    ...REFERENCIAS_DE_PRUEBA,
    ...aparte,
    partos: new PartosEnMemoria(),
    cierre: new RevisorDelCierre(aparte.cierres),
    ...cambios,
  };
  return { dependencias, repositorio, ...aparte };
}
