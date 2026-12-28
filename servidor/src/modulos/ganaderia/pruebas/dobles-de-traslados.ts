import { MovimientosEnMemoria } from './dobles-de-movimientos.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { RevisorDelCierre } from '../aplicacion/casos-uso/cierre/revisor-del-cierre.js';
import { CierresEnMemoria } from './dobles-de-cierre.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { ConfiguracionDeGanaderiaFija } from './dobles-de-ganaderia.js';
import type { DependenciasDeTraslados } from '../aplicacion/casos-uso/traslados/dependencias-de-traslados.js';
import type { FichaDeTrasladoDto, TrasladoDto } from '../aplicacion/dto/traslado.dto.js';
import type { ConsultasTraslados } from '../aplicacion/puertos/consultas-traslados.js';
import type {
  DestinoDeMovimiento,
  MovimientosDelHato,
  RestitucionDeTraslado,
  SalidaDeLote,
  RestitucionesDeTraslados,
  UbicacionDeTraslado,
} from '../aplicacion/puertos/movimientos-del-hato.js';
import type { RepositorioTraslados } from '../aplicacion/puertos/repositorio-traslados.js';
import type { AnimalParaMover } from '../dominio/movimiento-de-animales.js';
import type { Traslado, TrasladoId } from '../dominio/traslado.js';
import { LocalidadesDePrueba, PertenenciasEnMemoria, LotesEnMemoria } from './dobles-de-lotes.js';
import { InstalacionesEnMemoria } from './dobles-de-instalaciones.js';

/** Una ubicación de la prueba: la vigente tiene `hasta` nulo. */
interface UbicacionEnMemoria {
  animalId: string;
  desde: string;
  hasta: string | null;
  localidadId: string;
  parcelaId: string | null;
  trasladoId: string | null;
}

/** El hato de la prueba: los animales con sus ubicaciones; mueve y deshace como la base de datos. */
export class HatoEnMemoria implements MovimientosDelHato, RestitucionesDeTraslados {
  readonly datos = new Map<string, AnimalParaMover>();
  readonly ubicaciones: UbicacionEnMemoria[] = [];

  poner(animal: Partial<AnimalParaMover> & { id: string }): void {
    const completo: AnimalParaMover = {
      arete: animal.id,
      especie: 'bovino',
      categoria: 'vaca',
      estado: 'en_hato',
      localidadId: 'finca',
      parcelaId: null,
      loteId: null,
      desdeEnUbicacion: '2026-01-01',
      desdeEnLote: null,
      ...animal,
    };
    this.datos.set(animal.id, completo);
    this.ubicaciones.push({
      animalId: animal.id,
      desde: completo.desdeEnUbicacion,
      hasta: null,
      localidadId: completo.localidadId,
      parcelaId: completo.parcelaId,
      trasladoId: null,
    });
  }

  async animales(ids: string[]): Promise<AnimalParaMover[]> {
    return ids.flatMap((id) => this.datos.get(id) ?? []);
  }

  async animalesDelLote(loteId: string): Promise<AnimalParaMover[]> {
    return [...this.datos.values()].filter((animal) => animal.loteId === loteId);
  }

  async reubicar(animalIds: string[], destino: DestinoDeMovimiento): Promise<void> {
    for (const id of animalIds) {
      const vigente = this.ubicaciones.find((u) => u.animalId === id && u.hasta === null)!;
      vigente.hasta = sumarDias(destino.fecha, -1);
      const { localidadId, parcelaId, trasladoId, fecha } = destino;
      this.ubicaciones.push({ animalId: id, desde: fecha, hasta: null, localidadId, parcelaId, trasladoId });
      const animal = this.datos.get(id)!;
      const loteId = destino.sacarDelLote ? null : animal.loteId;
      this.datos.set(id, { ...animal, localidadId, parcelaId, loteId, desdeEnUbicacion: fecha });
    }
  }

  async ubicacionesDelTraslado(trasladoId: string): Promise<UbicacionDeTraslado[]> {
    return this.ubicaciones
      .filter((u) => u.trasladoId === trasladoId)
      .map(({ animalId, hasta }) => {
        const { loteId, localidadId } = this.datos.get(animalId)!;
        return { animalId, hasta, loteId, loteLocalidadId: loteId === null ? null : localidadId };
      });
  }

  async salidasDeLote(): Promise<SalidaDeLote[]> {
    return [];
  }

  async restituir({ trasladoId, fecha }: RestitucionDeTraslado): Promise<void> {
    const propias = this.ubicaciones.filter((u) => u.trasladoId === trasladoId);
    for (const propia of propias) {
      this.ubicaciones.splice(this.ubicaciones.indexOf(propia), 1);
      const anterior = this.ubicaciones.find(
        (u) => u.animalId === propia.animalId && u.hasta === sumarDias(fecha, -1),
      )!;
      anterior.hasta = null;
      const animal = this.datos.get(propia.animalId)!;
      this.datos.set(propia.animalId, { ...animal, localidadId: anterior.localidadId, parcelaId: anterior.parcelaId });
    }
  }
}

/** Los traslados de la prueba; `guardar` dice si el operador podía escribir (las dos fincas) según `escribe`. */
export class TrasladosEnMemoria implements RepositorioTraslados, ConsultasTraslados {
  readonly registros = new Map<string, Traslado>();
  escribe = true;

  async buscar(id: TrasladoId): Promise<Traslado | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(traslado: Traslado): Promise<void> {
    this.registros.set(traslado.id.valor, traslado);
  }

  async guardar(traslado: Traslado): Promise<boolean> {
    if (this.escribe) this.registros.set(traslado.id.valor, traslado);
    return this.escribe;
  }

  async listar(): Promise<TrasladoDto[]> {
    return [...this.registros.values()].map((traslado) => this.dto(traslado));
  }

  async ficha(trasladoId: string): Promise<FichaDeTrasladoDto> {
    const traslado = this.registros.get(trasladoId);
    if (!traslado) throw new RecursoNoEncontrado('El traslado');
    return { ...this.dto(traslado), animales: [], cabezasDeLote: [] };
  }

  private dto(traslado: Traslado): TrasladoDto {
    const { id, empresaId, anuladoEn, anuladoPor, ...datos } = traslado.instantanea();
    return {
      ...datos,
      id: id.valor,
      anuladoEn: anuladoEn?.toISOString() ?? null,
      localidadDeOrigenNombre: datos.localidadDeOrigenId,
      localidadDeDestinoNombre: datos.localidadDeDestinoId,
      parcelaDeDestinoNombre: null,
      loteNombre: null,
      conInstalacion: false,
    };
  }
}

const PARCELAS_DE_PRUEBA: DependenciasDeTraslados['parcelas'] = {
  potreroEnFecha: async () => ({
    localidadId: 'finca',
    nombre: 'P1',
    activa: true,
    superficieUtilM2: null,
    uso: 'pastoreo',
  }),
};

/** El libro de cabezas vacío y sin retiros. */
const libroEnMemoria = () => ({
  libro: new MovimientosEnMemoria(),
  retiros: { deCarne: async () => null, deHuevos: async () => null, tratamientosPosteriores: async () => [] },
  registros: { delLote: async () => [] },
});

/** Todo lo que usan los casos de uso de traslados, en memoria; el que quiera cambiar algo lo pisa al armar. */
export function dependenciasDeTrasladosEnMemoria(cambios: Partial<DependenciasDeTraslados> = {}) {
  const hato = new HatoEnMemoria();
  const traslados = new TrasladosEnMemoria();
  const [lotes, instalaciones] = [new LotesEnMemoria(new PertenenciasEnMemoria()), new InstalacionesEnMemoria()];
  const [auditoria, publicador] = [new AuditoriaEnMemoria(), new PublicadorEventosEnMemoria()];
  const cierres = new CierresEnMemoria();
  const dependencias: DependenciasDeTraslados = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: traslados,
    consultas: traslados,
    ...{ movimientos: hato, restituciones: hato },
    ...{ lotes, instalaciones },
    ...libroEnMemoria(),
    localidades: new LocalidadesDePrueba(),
    parcelas: PARCELAS_DE_PRUEBA,
    configuracion: new ConfiguracionDeGanaderiaFija(),
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
    correlativos: new CorrelativosEnMemoria(),
    publicadorDeEventos: publicador,
    cierre: new RevisorDelCierre(cierres),
    ...cambios,
  };
  return { dependencias, hato, traslados, lotes, instalaciones, auditoria, publicador, cierres };
}
