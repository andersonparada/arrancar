import { TOPES_POR_OMISION, type TopeDeMortalidad } from '../dominio/tope-de-mortalidad.js';
import type { AlcanceDeConteo } from '../dominio/conteo.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ArticuloLigable, ArticulosDeInventarios } from '../aplicacion/puertos/articulos-de-inventarios.js';
import type { ConfiguracionDeGanaderia } from '../aplicacion/puertos/configuracion-de-ganaderia.js';
import type { TopesDeIndicadores } from '../dominio/indicadores-por-finca.js';
import type { Especie, ParametrosDeEspecie } from '../dominio/especies.js';
import type { ValoresPorEspecie } from '../dominio/parametros-de-especie.js';

/**
 * Configuración fija para las pruebas de los casos de uso: por omisión, bovinos y búfalos y los umbrales del
 * catálogo (los valores que se pasen en `parametros` cambian el de esa clave).
 */
export class ConfiguracionDeGanaderiaFija implements ConfiguracionDeGanaderia {
  constructor(
    public habilitadas: Especie[] = ['bovino', 'bubalino'],
    private readonly parametros: Partial<Record<keyof ParametrosDeEspecie, ValoresPorEspecie>> = {},
    private readonly kgPorUa = 450,
  ) {}

  /** Meses de tolerancia de edad de la revisión del cierre. */
  tolerancia = 3;

  /** Lo que dice `ganaderia.conteos.alcance_predeterminado`. */
  alcanceDeConteo: AlcanceDeConteo = 'finca';

  async alcancePredeterminadoDeConteo(): Promise<AlcanceDeConteo> {
    return this.alcanceDeConteo;
  }

  /** Lo que dice `ganaderia.ubicacion.potrero_obligatorio`. */
  exigePotrero = false;

  async topeDeMortalidad(_operador: unknown, especie: Especie): Promise<TopeDeMortalidad> {
    return TOPES_POR_OMISION[especie] ?? { porcentaje: 0, cabezas: 0 };
  }

  async potreroObligatorio(): Promise<boolean> {
    return this.exigePotrero;
  }

  async mesesExtraParaVientre(): Promise<number> {
    return 6;
  }

  async incluirEnSociedadEnIndicadores(): Promise<boolean> {
    return true;
  }

  async topesDeIndicadores(): Promise<TopesDeIndicadores> {
    return { diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 };
  }

  async toleranciaDeEdadEnMeses(): Promise<number> {
    return this.tolerancia;
  }

  async kgPorUnidadAnimal(): Promise<number> {
    return this.kgPorUa;
  }

  async especiesHabilitadas(): Promise<Especie[]> {
    return this.habilitadas;
  }

  async parametro(_operador: unknown, clave: keyof ParametrosDeEspecie): Promise<ValoresPorEspecie> {
    return this.parametros[clave] ?? {};
  }
}

/** Artículos de Inventarios que existen en la prueba; un `id` que no esté aquí es de otra empresa. */
export class ArticulosDeInventariosEnMemoria implements ArticulosDeInventarios {
  constructor(private readonly existentes: ArticuloLigable[] = []) {}

  async exigir(articuloId: string): Promise<void> {
    if (!this.existentes.some((articulo) => articulo.id === articuloId)) throw new RecursoNoEncontrado('El artículo');
  }

  async listar(): Promise<ArticuloLigable[]> {
    return this.existentes;
  }
}
