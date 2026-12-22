import type { RebajaDePresupuesto } from '../dominio/rebaja-de-presupuesto.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { AuditoriaEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DivisionDto, FiltrosDeDivisiones } from '../aplicacion/dto/division.dto.js';
import {
  fotoDelOrigenDe,
  type AnteriorDeLaDivision,
  type FotoDelOrigen,
  type FotosDeDivision,
} from '../aplicacion/puertos/fotos-de-division.js';
import type {
  ConsultasDeDivisiones,
  CostosParaDividir,
  RepositorioDeDivisiones,
} from '../aplicacion/puertos/divisiones.js';
import type { DivisionDeCiclo, DivisionId } from '../dominio/division-de-ciclo.js';
import { centesimasATexto } from '../dominio/superficie.js';
import type { CostoDeRubro } from '../dominio/traslado-de-costos.js';

function aDto(division: DivisionDeCiclo): DivisionDto {
  const p = division.instantanea();
  return {
    id: p.id.valor,
    localidadId: p.localidadId,
    cicloDeOrigenId: p.cicloDeOrigenId,
    cicloDeOrigenCodigo: 'ORIGEN',
    cicloNuevoId: p.cicloNuevoId,
    cicloNuevoCodigo: 'NUEVO',
    fecha: p.fecha,
    areaTrasladadaM2: centesimasATexto(p.areaTrasladadaCentesimas),
    areaDelOrigenM2: centesimasATexto(p.areaDelOrigenCentesimas),
    monto: deCentavos(p.montoCentavos),
    politicaDeCostoTardio: p.politicaDeCostoTardio,
    estado: p.estado,
    fechaDeAnulacion: p.anulacion?.fecha ?? null,
    motivoDeAnulacion: p.anulacion?.motivo ?? null,
    ajustes: [],
    renglones: p.renglones.map((r) => ({
      rubroId: r.rubroId,
      rubroNombre: 'Rubro',
      monto: deCentavos(r.montoCentavos),
    })),
  };
}

/** Divisiones en memoria: el repositorio y las consultas de una sola vez. */
export class DivisionesEnMemoria implements RepositorioDeDivisiones, ConsultasDeDivisiones {
  readonly guardadas: DivisionDeCiclo[] = [];
  posterior = false;
  readonly rebajas = new Map<string, RebajaDePresupuesto[]>();

  async buscarBloqueando(id: DivisionId): Promise<DivisionDeCiclo | null> {
    return this.guardadas.find((division) => division.id.valor === id.valor) ?? null;
  }

  async agregar(division: DivisionDeCiclo): Promise<void> {
    this.guardadas.push(division);
  }

  async hayPosterior(): Promise<boolean> {
    return this.posterior;
  }

  async agregarRebajas(division: DivisionDeCiclo, rebajas: readonly RebajaDePresupuesto[]): Promise<void> {
    this.rebajas.set(division.id.valor, [...rebajas]);
  }

  async rebajasDe(id: DivisionId): Promise<RebajaDePresupuesto[]> {
    return this.rebajas.get(id.valor) ?? [];
  }

  async guardarAnulacion(): Promise<void> {}

  async listar(_filtros: FiltrosDeDivisiones): Promise<DivisionDto[]> {
    return this.guardadas.map(aDto);
  }

  async obtener(divisionId: string): Promise<DivisionDto> {
    const encontrada = this.guardadas.find((division) => division.id.valor === divisionId);
    if (!encontrada) throw new RecursoNoEncontrado('La división');
    return aDto(encontrada);
  }
}

/** Lo que el auxiliar diría de un ciclo, dicho a mano. */
export class CostosFijos implements CostosParaDividir {
  cosechas = false;
  ultima: string | null = null;
  movimientosPropios = false;

  constructor(public acumulado: CostoDeRubro[] = []) {}

  async ultimaFecha(): Promise<string | null> {
    return this.ultima;
  }

  async hayCosechas(): Promise<boolean> {
    return this.cosechas;
  }

  async acumuladoPorRubro(): Promise<CostoDeRubro[]> {
    return this.acumulado;
  }

  async tieneMovimientosPropios(): Promise<boolean> {
    return this.movimientosPropios;
  }
}

/** Las fotos del origen, leídas de la auditoría en memoria como las lee la real de `core.auditoria`. */
export class FotosDeDivisionEnMemoria implements FotosDeDivision {
  constructor(private readonly auditoria: AuditoriaEnMemoria) {}

  async delOrigen(divisionId: string): Promise<FotoDelOrigen | null> {
    const entrada = [...this.auditoria.entradas]
      .reverse()
      .find((fila) => fila.accion === 'dividir' && fila.registroId === divisionId);
    return entrada ? fotoDelOrigenDe(entrada.anterior as AnteriorDeLaDivision) : null;
  }
}
