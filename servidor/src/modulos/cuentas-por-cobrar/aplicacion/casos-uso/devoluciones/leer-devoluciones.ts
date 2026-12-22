import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import type { FiltroDeDevoluciones, MedioDeBancos } from '../../puertos/puertos-de-devoluciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Lectura = Pick<DependenciasDeDevolver, 'guardia' | 'lecturas'>;

export class ListarDevoluciones extends CasoDeUsoConFuncion<
  { filtro: FiltroDeDevoluciones; paginacion: { pagina: number; limite: number } },
  { filas: DevolucionDto[]; total: number }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Lectura) {
    super(dependencias.guardia);
  }

  protected async correr(
    _operador: Operador,
    { filtro, paginacion }: { filtro: FiltroDeDevoluciones; paginacion: { pagina: number; limite: number } },
  ): Promise<{ filas: DevolucionDto[]; total: number }> {
    const { filas, total } = await this.dependencias.lecturas.listar(filtro, paginacion);
    return { filas: filas.map(devolucionDto), total };
  }
}

/** Una devolución con de dónde salió. @throws RecursoNoEncontrado */
export class ObtenerDevolucion extends CasoDeUsoConFuncion<string, DevolucionDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Lectura) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, id: string): Promise<DevolucionDto> {
    const devolucion = await this.dependencias.lecturas.buscar(id);
    if (!devolucion) throw new RecursoNoEncontrado('La devolución');
    return devolucionDto(devolucion);
  }
}

export interface MediosParaDevolverDto {
  bancosActivo: boolean;
  cuentas: MedioDeBancos[];
  chequeras: MedioDeBancos[];
}

/** Con qué se puede devolver: las cuentas y chequeras de Bancos, o nada si la cuenta no lo tiene. */
export class ObtenerMediosDeDevolucion extends CasoDeUsoConFuncion<void, MediosParaDevolverDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeDevolver, 'guardia' | 'banco' | 'entorno' | 'reloj'>) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<MediosParaDevolverDto> {
    const { banco, entorno, reloj } = this.dependencias;
    if (!(await entorno.bancosActivo(operador))) return { bancosActivo: false, cuentas: [], chequeras: [] };
    return { bancosActivo: true, ...(await banco.medios(operador, await reloj.hoy(operador))) };
  }
}
