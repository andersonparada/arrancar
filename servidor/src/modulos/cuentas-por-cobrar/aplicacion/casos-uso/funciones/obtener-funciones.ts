import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FuncionesSinConfigurar } from '../../../dominio/errores-de-funciones.js';
import type { FuncionesDto } from '../../dto/funciones.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  funciones: FuncionesDeLaEmpresa;
}

/** Lo que la empresa tiene encendido, para la pantalla «Funciones de Ventas y cobros». */
export class ObtenerFunciones extends CasoDeUsoConFuncion<void, FuncionesDto> {
  readonly requisito = exento('Solo lee las funciones: no necesita que haya alguna encendida');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<FuncionesDto> {
    const funciones = await this.dependencias.funciones.leer();
    if (!funciones) throw new FuncionesSinConfigurar();
    return { ...funciones };
  }
}
