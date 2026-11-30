import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { celdaDeParcelas, type FilaDeContratoEnExcel } from '../../contratos-en-excel.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/** Los contratos que el operador ve, con los códigos de sus parcelas, para exportar a Excel. */
export class ListarContratosParaExcel {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  ejecutar(operador: Operador): Promise<FilaDeContratoEnExcel[]> {
    const { unidadDeTrabajo, consultasDeContratos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultasDeContratos.listar({})).map((contrato) => ({
        ...contrato,
        parcelasCodigos: celdaDeParcelas(contrato),
      })),
    );
  }
}
