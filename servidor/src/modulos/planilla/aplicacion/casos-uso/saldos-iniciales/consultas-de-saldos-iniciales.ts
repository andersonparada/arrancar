import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

type Lectura = Pick<DependenciasDeSaldosIniciales, 'unidadDeTrabajo' | 'consultas'>;

/** Los saldos iniciales de la empresa, por nombre de la persona; solo los de los lugares que el operador ve. */
export class ListarSaldosIniciales {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador): Promise<SaldoInicialDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}

export class ObtenerSaldoInicial {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  ejecutar(operador: Operador, saldoId: string): Promise<SaldoInicialDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(saldoId));
  }
}
