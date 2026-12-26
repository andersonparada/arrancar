import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { LaborDto, PrecioDeLaborDto } from '../aplicacion/dto/labor.dto.js';
import type * as puertos from '../aplicacion/puertos/puertos-de-labores.js';
import type { DependenciasDePrecios } from '../aplicacion/casos-uso/precios-de-labor/dependencias-de-precios.js';
import type { FormaDeLabor } from '../dominio/forma-de-labor.js';
import type { Labor } from '../dominio/labor.js';
import type { PrecioVigente } from '../dominio/reglas-de-precio.js';

export class LaboresEnMemoria implements puertos.RepositorioDeLabores, puertos.ConsultasDeLabores {
  readonly labores = new Map<string, Labor>();
  readonly formas = new Map<string, FormaDeLabor>();

  buscar = async ({ valor }: { valor: string }) => this.labores.get(valor) ?? null;
  bloquear = this.buscar;
  agregar = async (labor: Labor) => void this.labores.set(labor.id.valor, labor);
  guardar = this.agregar;
  eliminarLabor = async (labor: Labor) => void this.labores.delete(labor.id.valor);
  eliminar = this.eliminarLabor;
  buscarForma = async ({ valor }: { valor: string }) => this.formas.get(valor) ?? null;
  bloquearForma = this.buscarForma;
  agregarForma = async (forma: FormaDeLabor) => void this.formas.set(forma.id.valor, forma);
  guardarForma = this.agregarForma;
  eliminarForma = async (forma: FormaDeLabor) => void this.formas.delete(forma.id.valor);
  quitarPredeterminada = async () => {};

  async formasDe({ valor }: { valor: string }) {
    return [...this.formas.values()].filter((forma) => forma.instantanea().laborId.valor === valor);
  }

  async obtener(id: string): Promise<LaborDto> {
    const labor = this.labores.get(id);
    if (!labor) throw new RecursoNoEncontrado('La labor');
    const { id: _id, empresaId: _empresa, ...datos } = labor.instantanea();
    const formas = (await this.formasDe({ valor: id })).map((forma) => {
      const { id: formaId, laborId, empresaId, ...resto } = forma.instantanea();
      return {
        ...resto,
        id: formaId.valor,
        laborId: laborId.valor,
        conceptoNombre: 'Concepto',
        preciosVigentes: [],
        preciosProximos: [],
      };
    });
    return { ...datos, id, formas };
  }

  listar = () => Promise.all([...this.labores.keys()].map((id) => this.obtener(id)));
}

export class PreciosEnMemoria implements puertos.RepositorioDePrecios {
  readonly filas: PrecioDeLaborDto[] = [];

  async vigentes(formaIds: readonly string[]): Promise<PrecioVigente[]> {
    return this.filas.filter((fila) => fila.estado === 'vigente' && formaIds.includes(fila.formaDeLaborId));
  }

  async agregar({ empresaId: _empresa, ...precio }: puertos.PrecioNuevo): Promise<void> {
    this.filas.push({ ...precio, localidadNombre: null, estado: 'vigente', motivoDeAnulacion: null });
  }

  async anular(id: string, motivo: string): Promise<void> {
    Object.assign(await this.obtener(id), { estado: 'anulado', motivoDeAnulacion: motivo });
  }

  listar = async () => this.filas;

  async obtener(id: string): Promise<PrecioDeLaborDto> {
    const fila = this.filas.find((precio) => precio.id === id);
    if (!fila) throw new RecursoNoEncontrado('El precio');
    return fila;
  }
}

export interface EscenarioDeLabores {
  modulos: Set<string>;
  usadas: Set<string>;
  ultimoDia: string | null;
  minimos: { hoy: string; futuro?: { desde: string; diario: string } };
  /** Las que el usuario ve. */
  localidades: puertos.LocalidadDeLabores[];
}

const CONCEPTOS: Record<string, string> = { jornal: 'por_dia', hora_ordinaria: 'por_hora', destajo: 'por_unidad' };

function conceptosDeLey(): puertos.ConceptosDeFormas {
  const conceptoDe = (clave: string) => ({
    id: clave,
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    formaDeCalculo: CONCEPTOS[clave] ?? '',
    activo: true,
  });
  return { porClave: async (clave) => conceptoDe(clave), obtener: async (id) => conceptoDe(id) };
}

function minimosDe(escenario: EscenarioDeLabores): puertos.MinimosDeLabores {
  return {
    diario: async ({ fecha, departamentos }) => {
      // Como el de la ley: sin una finca donde mirar, no se sabe.
      if (departamentos.length === 0) return null;
      const { hoy, futuro } = escenario.minimos;
      return futuro && fecha >= futuro.desde ? futuro.diario : hoy;
    },
    cambiosDespuesDe: async () => (escenario.minimos.futuro ? [escenario.minimos.futuro.desde] : []),
  };
}

function usoDe(escenario: EscenarioDeLabores): puertos.UsoDeLabores {
  return {
    formaEnUso: async (id) => escenario.usadas.has(id),
    precioEnUso: async (id) => escenario.usadas.has(id),
    diasSinSiembra: async () => [],
    ultimoDiaConPrecio: async () => escenario.ultimoDia,
  };
}

export const finca = (id: string, nombre = 'La finca'): puertos.LocalidadDeLabores => ({
  id,
  nombre,
  departamentoCodigo: '05',
  activo: true,
});

const SIN_ENLACES: DependenciasDePrecios['cultivos'] = {
  enlaces: async () => ({ seDice: false, libres: [], enlazados: [] }),
  enlazar: async () => ({ enlazados: 0 }),
};

const SIN_PENDIENTES: DependenciasDePrecios['pendientes'] = {
  tomarDias: async () => undefined,
  completar: async () => ({ renglones: 0, sinVer: 0, enPlanillaCerrada: false }),
};

const escenarioInicial = (): EscenarioDeLabores => ({
  modulos: new Set(['planilla']),
  usadas: new Set(),
  ultimoDia: null,
  minimos: { hoy: '119.21' },
  localidades: [finca('finca')],
});

/** Las dependencias de las labores, en memoria; `escenario` se cambia durante la prueba. */
export function escenarioDeLabores() {
  const escenario = escenarioInicial();
  const labores = new LaboresEnMemoria();
  const precios = new PreciosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDePrecios = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: new RelojFijo('2026-12-23'),
    modulos: { activosPara: async () => escenario.modulos },
    cultivos: SIN_ENLACES,
    labores,
    consultas: labores,
    precios,
    uso: usoDe(escenario),
    conceptos: conceptosDeLey(),
    localidades: { visibles: async () => escenario.localidades },
    sembrar: { ejecutar: async () => {} },
    minimos: minimosDe(escenario),
    pendientes: SIN_PENDIENTES,
  };
  return { escenario, labores, precios, auditoria, dependencias };
}
