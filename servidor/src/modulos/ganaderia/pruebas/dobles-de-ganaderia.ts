import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ArticuloLigable, ArticulosDeInventarios } from '../aplicacion/puertos/articulos-de-inventarios.js';
import type { ConfiguracionDeGanaderia } from '../aplicacion/puertos/configuracion-de-ganaderia.js';
import type { Especie } from '../dominio/especies.js';

/** Configuración fija para las pruebas de los casos de uso: por omisión, bovinos y búfalos. */
export class ConfiguracionDeGanaderiaFija implements ConfiguracionDeGanaderia {
  constructor(private readonly habilitadas: Especie[] = ['bovino', 'bubalino']) {}

  async especiesHabilitadas(): Promise<Especie[]> {
    return this.habilitadas;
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
