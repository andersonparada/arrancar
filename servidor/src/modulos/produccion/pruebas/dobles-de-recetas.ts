import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { RecetaDto } from '../aplicacion/dto/receta.dto.js';
import type { DependenciasDeRecetas } from '../aplicacion/casos-uso/recetas/dependencias-de-recetas.js';
import type { RenglonPorMedir } from '../aplicacion/puertos/inventario-para-recetas.js';
import type { RepositorioDeRecetas } from '../aplicacion/puertos/repositorio-de-recetas.js';
import type { GrafoDeRecetas } from '../dominio/circulo.js';
import { articuloDe, type Receta, type Version } from '../dominio/receta.js';

export class RepositorioDeRecetasEnMemoria implements RepositorioDeRecetas {
  readonly recetas = new Map<string, Receta>();
  readonly escritas = new Map<string, Version>();
  grafoDevuelto: GrafoDeRecetas = new Map();
  alVender: string[] = [];
  usados: string[] = [];
  salenDeVarios: string[] = [];

  async bloquearRecetas(): Promise<void> {}

  async buscar(id: string): Promise<Receta | null> {
    return this.recetas.get(id) ?? null;
  }

  async articulosAlVender(): Promise<string[]> {
    return [];
  }

  async recetasAlVender(articuloIds: readonly string[]): Promise<Receta[]> {
    const ids = await this.hechosAlVender(articuloIds);
    return [...this.recetas.values()].filter((receta) => receta.activa && ids.includes(articuloDe(receta)));
  }

  async versiones(recetaId: string): Promise<Version[]> {
    return [...this.escritas.values()].filter((v) => v.recetaId === recetaId).sort((a, b) => b.numero - a.numero);
  }

  async version(versionId: string): Promise<{ receta: Receta; version: Version } | null> {
    const version = this.escritas.get(versionId);
    const receta = version && this.recetas.get(version.recetaId);
    return receta ? { receta, version } : null;
  }

  async nombresDeArticulos(ids: readonly string[]): Promise<Map<string, string>> {
    return new Map(ids.map((id) => [id, id]));
  }

  async agregar(receta: Receta): Promise<void> {
    this.recetas.set(receta.id, receta);
  }

  async guardar(receta: Receta): Promise<void> {
    this.recetas.set(receta.id, receta);
  }

  async eliminar(id: string): Promise<void> {
    this.recetas.delete(id);
  }

  async guardarBorrador(version: Version): Promise<void> {
    this.escritas.set(version.id, version);
  }

  async publicar(versionId: string, vigenteDesde: string): Promise<void> {
    this.escritas.set(versionId, { ...this.escritas.get(versionId)!, estado: 'publicada', vigenteDesde });
  }

  async grafo(): Promise<GrafoDeRecetas> {
    return this.grafoDevuelto;
  }

  async hechosAlVender(ids: readonly string[]): Promise<string[]> {
    return this.alVender.filter((id) => ids.includes(id));
  }

  async saleDeUnaDeVarios(articuloId: string): Promise<boolean> {
    return this.salenDeVarios.includes(articuloId);
  }

  async seUsaComoIngrediente(articuloId: string): Promise<boolean> {
    return this.usados.includes(articuloId);
  }
}

/** Todo se mide en su unidad base con costo por artículo; recuerda lo marcado. */
export class InventarioDeRecetasEnMemoria {
  readonly marcas: Array<[string, boolean]> = [];
  readonly costos = new Map<string, string>();

  async medir(_operador: unknown, renglones: RenglonPorMedir[]) {
    return renglones.map(({ articuloId, cantidad }) => ({
      ...{ articuloId, unidadBaseId: 'base', manejaLotes: false, manejaVencimiento: false, hayExistencia: false },
      cantidadBase: cantidad,
      costoUnitario: this.costos.get(articuloId) ?? '0',
      masaEnLibras: null as string | null,
    }));
  }

  async marcarSiLlevaExistencia(_operador: unknown, articuloId: string, lleva: boolean): Promise<void> {
    this.marcas.push([articuloId, lleva]);
  }
}

export class VentasDeRecetasEnMemoria {
  activas = true;
  /** Los productos de Ventas del artículo. */
  productos: string[] = [];
  readonly cambios: { articuloId: string; descarga: string; aplicar: boolean }[] = [];

  async estaActivo(): Promise<boolean> {
    return this.activas;
  }

  async cambiarDescarga(_operador: unknown, cambio: (typeof this.cambios)[number]): Promise<string[]> {
    this.cambios.push(cambio);
    return this.productos;
  }
}

export function dependenciasDeRecetasEnMemoria() {
  const repositorio = new RepositorioDeRecetasEnMemoria();
  const inventario = new InventarioDeRecetasEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const ventas = new VentasDeRecetasEnMemoria();
  const consultas = {
    listar: async () => [],
    obtener: async (id: string): Promise<RecetaDto> => {
      const receta = repositorio.recetas.get(id);
      if (!receta) throw new RecursoNoEncontrado('La receta');
      const versiones = (await repositorio.versiones(id)).map(({ recetaId: _r, renglones: _l, ...v }) => ({
        ...v,
        unidadNombre: '',
        ...{ renglones: [], productos: [] },
      }));
      return { ...receta, articuloCodigo: '', articuloNombre: '', versiones };
    },
  };
  const dependencias: DependenciasDeRecetas = {
    ...{ repositorio, inventario, auditoria, consultas, ventas },
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo('2026-03-28'),
  };
  return { dependencias, repositorio, inventario, auditoria, ventas };
}
