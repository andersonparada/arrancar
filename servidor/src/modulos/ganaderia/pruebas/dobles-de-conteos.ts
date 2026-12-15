import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  ConteoDto,
  FaltanteDelConteoDto,
  FichaDeConteoDto,
  FiltroDeConteos,
} from '../aplicacion/dto/conteo.dto.js';
import type { CabezasDelHato } from '../aplicacion/puertos/cabezas-del-hato.js';
import type { CabezasDePotrero, CorteDeCabezas, MovimientoDeCabezas } from '../dominio/cabezas-del-hato.js';
import type { CorteDeExistencias } from '../dominio/existencias-del-hato.js';
import type { ConsultasConteos } from '../aplicacion/puertos/consultas-conteos.js';
import type { ParcelasDeGanaderia, PotreroEnFecha } from '../aplicacion/puertos/parcelas-de-ganaderia.js';
import type { RepositorioConteos } from '../aplicacion/puertos/repositorio-conteos.js';
import type { Conteo, ConteoId } from '../dominio/conteo.js';
import {
  claseDeDiferencia,
  diferenciaDe,
  type FilaDeCabezas,
  type LineaDeConteo,
} from '../dominio/diferencias-de-conteo.js';

/** Los conteos de la prueba, con sus líneas y animales vistos, en mapas. */
export class ConteosEnMemoria implements RepositorioConteos, ConsultasConteos {
  private readonly registros = new Map<string, Conteo>();
  private readonly lineasPorConteo = new Map<string, LineaDeConteo[]>();
  private readonly vistosPorConteo = new Map<string, string[]>();

  async buscar(id: ConteoId): Promise<Conteo | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarParaActualizar(id: ConteoId): Promise<Conteo | null> {
    return this.buscar(id);
  }

  async agregar(conteo: Conteo): Promise<void> {
    this.registros.set(conteo.id.valor, conteo);
  }

  async guardarEstado(conteo: Conteo): Promise<void> {
    this.registros.set(conteo.id.valor, conteo);
  }

  async lineas(conteoId: ConteoId): Promise<LineaDeConteo[]> {
    return [...(this.lineasPorConteo.get(conteoId.valor) ?? [])];
  }

  async reemplazarLineas(conteo: Conteo, lineas: readonly LineaDeConteo[]): Promise<void> {
    this.lineasPorConteo.set(conteo.id.valor, [...lineas]);
  }

  async animalesContados(conteoId: ConteoId): Promise<string[]> {
    return [...(this.vistosPorConteo.get(conteoId.valor) ?? [])];
  }

  async agregarAnimalContado(conteo: Conteo, animalId: string): Promise<void> {
    const vistos = this.vistosPorConteo.get(conteo.id.valor) ?? [];
    if (!vistos.includes(animalId)) this.vistosPorConteo.set(conteo.id.valor, [...vistos, animalId]);
  }

  async quitarAnimalContado(conteo: Conteo, animalId: string): Promise<void> {
    const vistos = this.vistosPorConteo.get(conteo.id.valor) ?? [];
    this.vistosPorConteo.set(
      conteo.id.valor,
      vistos.filter((id) => id !== animalId),
    );
  }

  async reemplazarAnimalesContados(conteo: Conteo, animalIds: readonly string[]): Promise<void> {
    this.vistosPorConteo.set(conteo.id.valor, [...animalIds]);
  }

  async obtener(conteoId: string): Promise<FichaDeConteoDto> {
    const conteo = this.registros.get(conteoId);
    if (!conteo) throw new RecursoNoEncontrado('El conteo');
    const lineas = (this.lineasPorConteo.get(conteoId) ?? []).map((l) => {
      const diferencia = l.cabezasEnSistema === null ? null : diferenciaDe(l.cabezasContadas, l.cabezasEnSistema);
      const { loteId, ...resto } = l;
      void loteId;
      return {
        ...resto,
        parcelaNombre: null,
        diferencia,
        clase: diferencia === null ? null : claseDeDiferencia(diferencia),
      };
    });
    return {
      ...this.dto(conteo),
      lineas,
      animalesContados: this.vistosPorConteo.get(conteoId)?.length ?? 0,
      totalContadas: lineas.reduce((suma, l) => suma + l.cabezasContadas, 0),
      totalEnSistema:
        conteo.instantanea().estado === 'cerrado' ? lineas.reduce((s, l) => s + (l.cabezasEnSistema ?? 0), 0) : null,
    };
  }

  async listar({ localidadId, estado }: FiltroDeConteos): Promise<ConteoDto[]> {
    return [...this.registros.values()]
      .map((c) => this.dto(c))
      .filter((c) => (!localidadId || c.localidadId === localidadId) && (!estado || c.estado === estado))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  private dto(conteo: Conteo): ConteoDto {
    const { id, empresaId, cerradoEn, anuladoEn, anuladoPor, ...datos } = conteo.instantanea();
    return {
      ...datos,
      id: id.valor,
      localidadNombre: 'Finca',
      cerradoEn: cerradoEn?.toISOString() ?? null,
      anuladoEn: anuladoEn?.toISOString() ?? null,
    };
  }
}

/** Lo que el hato tenía en la finca, dicho a mano por la prueba (sin importar la fecha). */
export class CabezasDelHatoFijas implements CabezasDelHato {
  constructor(
    public filas: FilaDeCabezas[] = [],
    public animales: FaltanteDelConteoDto[] = [],
  ) {}

  async deLaFinca(): Promise<FilaDeCabezas[]> {
    return this.filas;
  }

  async animalesDeLaFinca(): Promise<FaltanteDelConteoDto[]> {
    return this.animales;
  }

  async existenciasEn(): Promise<CorteDeExistencias[]> {
    return [];
  }

  /** Lo que devuelve `cortesEn` y las fechas que se le pidieron. */
  cortes: CorteDeCabezas[] = [];
  fechasPedidas: string[] = [];

  async cortesEn(fecha: string): Promise<CorteDeCabezas[]> {
    this.fechasPedidas.push(fecha);
    return this.cortes;
  }

  async movimientosEntre(): Promise<MovimientoDeCabezas[]> {
    return [];
  }

  /** Lo que devuelve `cabezasPorPotreroEn`. */
  porPotrero: CabezasDePotrero[] = [];

  async cabezasPorPotreroEn(): Promise<CabezasDePotrero[]> {
    return this.porPotrero;
  }
}

/** Los potreros de la prueba: cada uno sabe de qué finca es; uno que no está aquí no existe para el operador. */
export class PotrerosDePrueba implements ParcelasDeGanaderia {
  constructor(private readonly deLaFinca: Record<string, string> = {}) {}

  async potreroEnFecha(_operador: Operador, parcelaId: string): Promise<PotreroEnFecha> {
    const localidadId = this.deLaFinca[parcelaId];
    if (!localidadId) throw new RecursoNoEncontrado('La parcela');
    return { localidadId, nombre: 'Potrero', activa: true, superficieUtilM2: null, uso: 'pastoreo' };
  }
}
