import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeSalidas } from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { salidaDto, type SalidaDeValoresDto } from '../../dto/salida-de-valores.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type DependenciasDeLectura = Pick<DependenciasDeSalidas, 'guardia' | 'lecturas'>;

/** Las salidas del dinero guardado, de la más nueva a la más antigua, también las anuladas. */
export class ListarSalidas extends CasoDeUsoConFuncion<
  { pagina: number; limite: number },
  { filas: SalidaDeValoresDto[]; total: number }
> {
  readonly requisito = exento('Solo lee');

  constructor(private readonly dependencias: DependenciasDeLectura) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, paginacion: { pagina: number; limite: number }) {
    const { filas, total } = await this.dependencias.lecturas.listar(paginacion);
    return { filas: filas.map(salidaDto), total };
  }
}

export class ObtenerSalida extends CasoDeUsoConFuncion<string, SalidaDeValoresDto> {
  readonly requisito = exento('Solo lee');

  constructor(private readonly dependencias: DependenciasDeLectura) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(_operador: Operador, id: string): Promise<SalidaDeValoresDto> {
    const fila = await this.dependencias.lecturas.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('La salida');
    return salidaDto(fila);
  }
}
