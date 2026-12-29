import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeCompensaciones } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import {
  compensacionDto,
  renglonesDelLado,
  type CompensacionDto,
  type DetalleDeCompensacionDto,
} from '../../dto/compensacion.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { FiltroDeCompensaciones } from '../../puertos/puertos-de-compensaciones.js';

export interface PeticionDeCompensaciones {
  filtro: FiltroDeCompensaciones;
  paginacion: { pagina: number; limite: number };
}

/** La ficha de una compensación con sus renglones, como quedaron al registrarla. */
export async function detalleDeCompensacion(
  { lecturas }: Pick<DependenciasDeCompensaciones, 'lecturas'>,
  id: string,
  avisos: string[] = [],
): Promise<DetalleDeCompensacionDto> {
  const leida = await lecturas.buscar(id);
  if (!leida) throw new RecursoNoEncontrado('La compensación');
  const renglones = await lecturas.renglones(id);
  return {
    ...compensacionDto(leida),
    porCobrar: renglonesDelLado(renglones, 'por_cobrar'),
    porPagar: renglonesDelLado(renglones, 'por_pagar'),
    avisos,
  };
}

export class ListarCompensaciones extends CasoDeUsoConFuncion<
  PeticionDeCompensaciones,
  { filas: CompensacionDto[]; total: number }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, { filtro, paginacion }: PeticionDeCompensaciones) {
    const { filas, total } = await this.dependencias.lecturas.listar(filtro, paginacion);
    return { filas: filas.map(compensacionDto), total };
  }
}

export class ObtenerCompensacion extends CasoDeUsoConFuncion<string, DetalleDeCompensacionDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected correr(_operador: Operador, id: string): Promise<DetalleDeCompensacionDto> {
    return detalleDeCompensacion(this.dependencias, id);
  }
}
