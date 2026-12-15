import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { CargoDto, FiltrosDeCargos } from '../aplicacion/dto/cargo-de-depreciacion.dto.js';
import type {
  ActivosDeCultivos,
  CampanaAbierta,
  ConsultasDeCargos,
  DatosDelActivo,
  DepreciacionDeActivos,
  DepreciacionDelActivo,
  ReferenciasDeCargos,
  RepositorioDeCargos,
  RubroPorOmision,
} from '../aplicacion/puertos/cargos-de-depreciacion.js';
import type { CargoDeDepreciacion, CargoId } from '../dominio/cargo-de-depreciacion.js';
import { ReferenciasDeAsignacionesEnMemoria } from './dobles-de-asignaciones.js';

function aDto(cargo: CargoDeDepreciacion): CargoDto {
  const p = cargo.instantanea();
  return {
    id: p.id.valor,
    activoFijoId: p.activoFijoId,
    activoCodigo: 'AF-1',
    activoDescripcion: 'Tractor',
    mes: p.mes,
    fecha: p.fecha,
    localidadId: p.localidadId,
    cicloId: p.cicloId,
    cicloCodigo: p.cicloId ? 'C-1' : null,
    rubroId: p.rubroId,
    rubroNombre: 'Otros',
    monto: deCentavos(p.montoCentavos),
    forma: p.forma,
    estado: p.estado,
    fechaDeAnulacion: p.anulacion?.fecha ?? null,
    motivoDeAnulacion: p.anulacion?.motivo ?? null,
    avisos: [],
  };
}

/** Cargos en memoria: el repositorio y las consultas de una sola vez; recuerda qué activos se bloquearon. */
export class CargosEnMemoria implements RepositorioDeCargos, ConsultasDeCargos {
  readonly guardados: CargoDeDepreciacion[] = [];
  readonly bloqueados: string[] = [];
  readonly mesesBloqueados: string[] = [];

  async buscarBloqueando(id: CargoId): Promise<CargoDeDepreciacion | null> {
    return this.guardados.find((cargo) => cargo.id.valor === id.valor) ?? null;
  }

  async agregar(cargo: CargoDeDepreciacion): Promise<void> {
    this.guardados.push(cargo);
  }

  async guardarAnulacion(): Promise<void> {}

  async bloquearMes(mes: string): Promise<void> {
    this.mesesBloqueados.push(mes);
  }

  async bloquearActivo(activoFijoId: string): Promise<void> {
    this.bloqueados.push(activoFijoId);
  }

  async cargadoVigente(entrada: { activoFijoId: string; mes: string }): Promise<number> {
    return this.vigentes(entrada).reduce((suma, p) => suma + p.montoCentavos, 0);
  }

  async existeVigente(entrada: { activoFijoId: string; mes: string; cicloId: string | null }): Promise<boolean> {
    return this.vigentes(entrada).some((p) => p.cicloId === entrada.cicloId);
  }

  async listar(_filtros: FiltrosDeCargos): Promise<CargoDto[]> {
    return this.guardados.map(aDto);
  }

  async obtener(cargoId: string): Promise<CargoDto> {
    const encontrado = this.guardados.find((cargo) => cargo.id.valor === cargoId);
    if (!encontrado) throw new RecursoNoEncontrado('El cargo por depreciación');
    return aDto(encontrado);
  }

  private vigentes({ activoFijoId, mes }: { activoFijoId: string; mes: string }) {
    return this.guardados
      .map((cargo) => cargo.instantanea())
      .filter((p) => p.estado === 'vigente' && p.activoFijoId === activoFijoId && p.mes === mes);
  }
}

/** La depreciación que se le diga por activo; responde solo los activos pedidos que conoce. */
export class DepreciacionFija implements DepreciacionDeActivos {
  constructor(public filas: DepreciacionDelActivo[] = []) {}

  async delMes(
    _operador: Operador,
    entrada: { activoIds?: string[]; localidadId?: string; mes: string },
  ): Promise<DepreciacionDelActivo[]> {
    return this.filas.filter((fila) => !entrada.activoIds || entrada.activoIds.includes(fila.activoId));
  }
}

/** Los activos conocidos y las campañas abiertas que se le digan, por plantación. */
export class ActivosDeCultivosEnMemoria implements ActivosDeCultivos {
  constructor(
    public activos: DatosDelActivo[] = [],
    public campanas: Record<string, CampanaAbierta | null> = {},
  ) {}

  async datosDe(activoIds: string[]): Promise<Map<string, DatosDelActivo>> {
    return new Map(this.activos.filter((a) => activoIds.includes(a.activoId)).map((a) => [a.activoId, a]));
  }

  async campanaAbierta(entrada: { plantacionId: string; mes: string }): Promise<CampanaAbierta | null> {
    return this.campanas[entrada.plantacionId] ?? null;
  }
}

/** Rubros y localidades conocidos, más los rubros por nombre que se le digan. */
export class ReferenciasDeCargosEnMemoria extends ReferenciasDeAsignacionesEnMemoria implements ReferenciasDeCargos {
  constructor(
    rubros: string[],
    localidades: string[],
    private readonly porNombre: Record<string, RubroPorOmision> = {},
  ) {
    super(rubros, localidades);
  }

  async rubroPorNombre(nombre: string): Promise<RubroPorOmision | null> {
    return this.porNombre[nombre] ?? null;
  }
}
