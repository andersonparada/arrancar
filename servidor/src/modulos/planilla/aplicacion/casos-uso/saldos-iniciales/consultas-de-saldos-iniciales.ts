import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaDeCorteDe } from '../../../dominio/saldo-inicial.js';
import type { SaldoInicialDto, TotalesDeProvisionesDto, TrabajadorParaSaldo } from '../../dto/saldo-inicial.dto.js';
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

export class ListarPersonasParaSaldo {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeSaldosIniciales,
      'unidadDeTrabajo' | 'consultas' | 'cargaInicial'
    >,
  ) {}

  /**
   * Las personas con relación vigente al corte, activas o no, que el operador ve. Sin fecha de inicio de la empresa no hay
   * corte y no hay a quién ofrecer.
   */
  ejecutar(operador: Operador): Promise<TrabajadorParaSaldo[]> {
    const { unidadDeTrabajo, consultas, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      return fechaDeInicio ? consultas.trabajadoresAlCorte(fechaDeCorteDe(fechaDeInicio)) : [];
    });
  }
}

/**
 * El cuadre propio de Planilla (§29): la suma de cada provisión de los saldos que el operador ve, que es lo que se compara
 * con el balance de apertura (o con el cuadre de Contabilidad). Si hay saldos que no ve, el total es parcial y lo dice.
 */
export class ObtenerTotalesDeSaldos {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador): Promise<TotalesDeProvisionesDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const visibles = await consultas.totalesVisibles();
      const { saldos: deLaEmpresa } = await consultas.totalesDeLaEmpresa();
      return { ...visibles, parcial: visibles.saldos < deLaEmpresa };
    });
  }
}
