import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type {
  AsignacionDto,
  FiltrosDeAsignaciones,
  FiltrosPorAsignar,
  LineaPorAsignarDto,
  MovimientoPorAsignarDto,
} from '../aplicacion/dto/asignacion.dto.js';
import type {
  ConsultasDeAsignaciones,
  ConsultasPorAsignar,
  ContadorDeAsignaciones,
  FechasAbiertas,
  OrigenesDeCosto,
  OrigenLeido,
  ReferenciasDeAsignaciones,
  RepositorioDeAsignaciones,
} from '../aplicacion/puertos/asignaciones.js';
import type { Asignacion, AsignacionId, OrigenDeAsignacion } from '../dominio/asignacion.js';

function aDto(asignacion: Asignacion): AsignacionDto {
  const { id, montoCentavos, anulacion, ...resto } = asignacion.instantanea();
  return {
    ...resto,
    id: id.valor,
    cicloCodigo: resto.cicloId ? 'C-1' : null,
    rubroNombre: 'Fletes',
    monto: deCentavos(montoCentavos),
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    avisos: [],
  };
}

/** Asignaciones en memoria: el repositorio y las consultas de una sola vez. */
export class AsignacionesEnMemoria implements RepositorioDeAsignaciones, ConsultasDeAsignaciones {
  readonly guardadas: Asignacion[] = [];

  async buscarBloqueando(id: AsignacionId): Promise<Asignacion | null> {
    return this.guardadas.find((asignacion) => asignacion.id.valor === id.valor) ?? null;
  }

  async agregar(asignacion: Asignacion): Promise<void> {
    this.guardadas.push(asignacion);
  }

  async guardarAnulacion(): Promise<void> {}

  async listar(_filtros: FiltrosDeAsignaciones): Promise<AsignacionDto[]> {
    return this.guardadas.map(aDto);
  }

  async obtener(asignacionId: string): Promise<AsignacionDto> {
    const encontrada = this.guardadas.find((asignacion) => asignacion.id.valor === asignacionId);
    if (!encontrada) throw new RecursoNoEncontrado('La asignación');
    return aDto(encontrada);
  }

  /** Lo asignado en vigente a una línea o a un movimiento, en centavos. */
  vigenteDe(llave: string): number {
    return this.guardadas
      .map((asignacion) => asignacion.instantanea())
      .filter((p) => p.estado === 'vigente' && (p.lineaDeDocumentoId === llave || p.movimientoBancarioId === llave))
      .reduce((suma, p) => suma + p.montoCentavos, 0);
  }
}

/** Líneas y movimientos conocidos por su id; lo asignado sale de las asignaciones en memoria. */
export class OrigenesEnMemoria implements OrigenesDeCosto {
  readonly bloqueados: string[] = [];

  constructor(
    private readonly origenes: OrigenLeido[],
    private readonly asignaciones: AsignacionesEnMemoria,
  ) {}

  async leer(origen: OrigenDeAsignacion, id: string): Promise<OrigenLeido | null> {
    return this.origenes.find((o) => o.origen === origen && o.id === id) ?? null;
  }

  async bloquear(_origen: OrigenDeAsignacion, id: string): Promise<void> {
    this.bloqueados.push(id);
  }

  async asignadoVigente(_origen: OrigenDeAsignacion, id: string): Promise<number> {
    return this.asignaciones.vigenteDe(id);
  }
}

/** Un origen asignable de una línea del libro, que cada prueba ajusta. */
export const lineaDePrueba = (cambios: Partial<OrigenLeido> = {}): OrigenLeido => ({
  origen: 'linea_de_compra',
  id: '00000000-0000-4000-8000-0000000000d1',
  documentoId: '00000000-0000-4000-8000-0000000000d2',
  conceptoId: '00000000-0000-4000-8000-0000000000d3',
  fecha: '2026-05-20',
  costoCentavos: 100_000,
  noAsignableMotivo: null,
  conceptoNoAsignable: false,
  pagaJornales: false,
  localidadId: null,
  sinFactura: false,
  ...cambios,
});

/** Un origen asignable de un egreso de Bancos. */
export const movimientoDePrueba = (cambios: Partial<OrigenLeido> = {}): OrigenLeido => ({
  origen: 'movimiento_bancario',
  id: '00000000-0000-4000-8000-0000000000e1',
  documentoId: null,
  conceptoId: '00000000-0000-4000-8000-0000000000e3',
  fecha: '2026-05-21',
  costoCentavos: 50_000,
  noAsignableMotivo: null,
  conceptoNoAsignable: false,
  pagaJornales: false,
  localidadId: null,
  sinFactura: true,
  ...cambios,
});

export class ReferenciasDeAsignacionesEnMemoria implements ReferenciasDeAsignaciones {
  constructor(
    private readonly rubros: string[] = [],
    private readonly localidades: string[] = [],
  ) {}

  async rubroActivo(rubroId: string): Promise<boolean> {
    return this.rubros.includes(rubroId);
  }

  async localidadVisible(localidadId: string): Promise<boolean> {
    return this.localidades.includes(localidadId);
  }
}

/** El primer día abierto que se le diga; `null` = todo abierto. */
export class FechasAbiertasFijas implements FechasAbiertas {
  constructor(public primerDia: string | null = null) {}

  async primerDiaAbierto(_operador: Operador, _fecha: string): Promise<string | null> {
    return this.primerDia;
  }
}

export class ContadorFijo implements ContadorDeAsignaciones {
  constructor(public cuenta = 0) {}

  async deLinea(): Promise<number> {
    return this.cuenta;
  }

  async deDocumento(): Promise<number> {
    return this.cuenta;
  }

  async deMovimiento(): Promise<number> {
    return this.cuenta;
  }
}

/** La bandeja con lo que se le entregue. */
export class PorAsignarFijo implements ConsultasPorAsignar {
  llamadas: string[] = [];

  constructor(
    private readonly lineasDe: LineaPorAsignarDto[] = [],
    private readonly movimientosDe: MovimientoPorAsignarDto[] = [],
  ) {}

  async lineas(_filtros: FiltrosPorAsignar): Promise<LineaPorAsignarDto[]> {
    this.llamadas.push('lineas');
    return this.lineasDe;
  }

  async movimientos(_filtros: FiltrosPorAsignar): Promise<MovimientoPorAsignarDto[]> {
    this.llamadas.push('movimientos');
    return this.movimientosDe;
  }
}
