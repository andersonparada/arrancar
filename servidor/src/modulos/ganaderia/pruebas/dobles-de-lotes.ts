import { PermisosFijos } from './dobles-de-leche.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeLotes } from '../aplicacion/casos-uso/lotes/dependencias-de-lotes.js';
import type { FichaDeLoteDto, LoteDto } from '../aplicacion/dto/lote.dto.js';
import type { ConsultasLotes } from '../aplicacion/puertos/consultas-lotes.js';
import type { PertenenciasALotes } from '../aplicacion/puertos/pertenencias-a-lotes.js';
import type { LocalidadesVisibles } from '../aplicacion/puertos/referencias-de-establecimientos.js';
import type { RepositorioLotes } from '../aplicacion/puertos/repositorio-lotes.js';
import type { HistoriaDelLote } from '../dominio/errores-de-lotes.js';
import type { Lote, LoteId } from '../dominio/lote.js';
import type { AnimalParaLote } from '../dominio/pertenencia-a-lote.js';
import { PesosRecientesEnMemoria } from './dobles-de-pesos-recientes.js';
import { InstalacionesEnMemoria } from './dobles-de-instalaciones.js';
import { ConfiguracionDeGanaderiaFija } from './dobles-de-ganaderia.js';
import { MovimientosEnMemoria } from './dobles-de-movimientos.js';

/** Guarda los lotes en memoria y responde tanto de repositorio como de consultas (con las cabezas que diga la prueba). */
export class LotesEnMemoria implements RepositorioLotes, ConsultasLotes {
  private readonly registros = new Map<string, Lote>();

  constructor(private readonly pertenencias: PertenenciasEnMemoria) {}

  async buscar(id: LoteId): Promise<Lote | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(lote: Lote): Promise<void> {
    this.registros.set(lote.id.valor, lote);
  }

  async guardar(lote: Lote): Promise<void> {
    this.registros.set(lote.id.valor, lote);
  }

  async eliminar(lote: Lote): Promise<void> {
    this.registros.delete(lote.id.valor);
  }

  async listar(): Promise<LoteDto[]> {
    const porNombre = (a: LoteDto, b: LoteDto) => a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map((lote) => this.dto(lote)).sort(porNombre);
  }

  async obtener(loteId: string): Promise<LoteDto> {
    const lote = this.registros.get(loteId);
    if (!lote) throw new RecursoNoEncontrado('El lote');
    return this.dto(lote);
  }

  async ficha(loteId: string): Promise<FichaDeLoteDto> {
    return { ...(await this.obtener(loteId)), instalacion: null, animales: [], saldos: [] };
  }

  private dto(lote: Lote): LoteDto {
    const { id, empresaId, ...datos } = lote.instantanea();
    const cabezas = this.pertenencias.cabezasDe(id.valor);
    return { ...datos, id: id.valor, localidadNombre: 'Finca', instalacionNombre: null, cabezas };
  }
}

/** Los animales de la prueba y en qué lote están; `agregar` y `sacar` hacen lo mismo que la base de datos. */
export class PertenenciasEnMemoria implements PertenenciasALotes {
  readonly animales = new Map<string, AnimalParaLote>();

  poner(animal: Partial<AnimalParaLote> & { id: string }): void {
    this.animales.set(animal.id, {
      arete: animal.id,
      especie: 'bovino',
      estado: 'en_hato',
      localidadId: 'finca',
      loteId: null,
      desdeEnLote: null,
      desdeEnUbicacion: '2025-01-01',
      fechaDeAlta: '2025-01-01',
      ...animal,
    });
  }

  cabezasDe(loteId: string): number {
    return [...this.animales.values()].filter((animal) => animal.loteId === loteId).length;
  }

  async animalesParaLote(animalIds: string[]): Promise<AnimalParaLote[]> {
    return animalIds.flatMap((id) => this.animales.get(id) ?? []);
  }

  historia: HistoriaDelLote = { primeraEntrada: null, ultimaSalida: null, primerTraslado: null };

  async historiaDelLote(): Promise<HistoriaDelLote> {
    return this.historia;
  }

  async cabezasVigentes(loteId: string): Promise<number> {
    return this.cabezasDe(loteId);
  }

  /** Falso imita a quien no ve todas las fincas. */
  veTodasLasFincas = true;

  async cabezasElDia(loteId: string, fecha: string): Promise<{ cabezas: number; completas: boolean }> {
    const delLote = [...this.animales.values()].filter((a) => a.loteId === loteId && (a.desdeEnLote ?? '') <= fecha);
    return { cabezas: delLote.length, completas: this.veTodasLasFincas };
  }

  async agregar(animalIds: string[], destino: { loteId: string; fecha: string }): Promise<void> {
    for (const id of animalIds)
      this.poner({ id, ...this.animales.get(id), loteId: destino.loteId, desdeEnLote: destino.fecha });
  }

  async sacar(animalIds: string[]): Promise<void> {
    for (const id of animalIds) this.poner({ ...this.animales.get(id)!, loteId: null, desdeEnLote: null });
  }
}

/** Las fincas de la prueba: solo existe `finca`; cualquier otra es de una finca que el operador no ve. */
export class LocalidadesDePrueba implements LocalidadesVisibles {
  async exigir(localidadId: string): Promise<void> {
    if (localidadId !== 'finca' && localidadId !== 'otra-finca') throw new RecursoNoEncontrado('La localidad');
  }

  async listar() {
    return [{ id: 'finca', codigo: 'F1', nombre: 'Finca' }];
  }
}

/** Todo lo que usan los casos de uso de lotes, en memoria; el que quiera cambiar algo lo pisa al armar. */
export function dependenciasDeLotesEnMemoria(cambios: Partial<DependenciasDeLotes> = {}) {
  const pertenencias = new PertenenciasEnMemoria();
  const lotes = new LotesEnMemoria(pertenencias);
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDeLotes = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: lotes,
    consultas: lotes,
    pertenencias,
    movimientos: new MovimientosEnMemoria(),
    registros: { delLote: async () => [] },
    terceros: { nombreDe: async () => 'Don Chepe' },
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
    configuracion: new ConfiguracionDeGanaderiaFija(),
    localidades: new LocalidadesDePrueba(),
    instalaciones: new InstalacionesEnMemoria(),
    pesos: new PesosRecientesEnMemoria(),
    permisos: new PermisosFijos(['ganaderia.pesajes.ver']),
    ...cambios,
  };
  return { dependencias, lotes, pertenencias, auditoria };
}
