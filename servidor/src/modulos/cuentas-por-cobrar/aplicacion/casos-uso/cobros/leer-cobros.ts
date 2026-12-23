import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  cobroDto,
  reciboDeCobroDto,
  type CobroConDetalleDto,
  type CobroDto,
  type ReciboDeCobroDto,
} from '../../dto/cobro.dto.js';
import type { FiltroDeCobros, PaginacionDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { DependenciasDeLeerCobros } from '../../apoyo/cobros/dependencias-de-cobros.js';
import { detalleDelCobro, filaDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** La lista de cobros, los más nuevos primero. */
export class ListarCobros extends CasoDeUsoConFuncion<
  { filtro: FiltroDeCobros; paginacion: PaginacionDeCobros },
  { filas: CobroDto[]; total: number }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(
    operador: Operador,
    { filtro, paginacion }: { filtro: FiltroDeCobros; paginacion: PaginacionDeCobros },
  ): Promise<{ filas: CobroDto[]; total: number }> {
    const { cobros } = this.dependencias;
    const { filas, total } = await cobros.listar(filtro, paginacion);
    return { filas: filas.map(cobroDto), total };
  }
}

/** Un cobro con lo que aplicó y retuvo. @throws RecursoNoEncontrado */
export class ObtenerCobro extends CasoDeUsoConFuncion<string, CobroConDetalleDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, id: string): Promise<CobroConDetalleDto> {
    const { cobros } = this.dependencias;
    return detalleDelCobro(cobros, id);
  }
}

/** El recibo de cobro para imprimir (§8.3 paso 6): sin efecto fiscal y con las retenciones en línea aparte. @throws RecursoNoEncontrado */
export class ObtenerReciboDeCobro extends CasoDeUsoConFuncion<string, ReciboDeCobroDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, id: string): Promise<ReciboDeCobroDto> {
    const { cobros } = this.dependencias;
    const fila = await filaDelCobro(cobros, id);
    const [aplicaciones, retenciones] = await Promise.all([cobros.aplicacionesDe(id), cobros.retencionesDe(id)]);
    return reciboDeCobroDto(fila, { aplicaciones, retenciones });
  }
}
