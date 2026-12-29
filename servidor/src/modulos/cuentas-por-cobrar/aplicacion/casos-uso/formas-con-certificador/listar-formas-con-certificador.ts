import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DependenciasDeFormasConCertificador,
  FormaConCertificadorDto,
} from '../../puertos/puertos-de-formas-con-certificador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ListarFormasConCertificador extends CasoDeUsoConFuncion<void, FormaConCertificadorDto[]> {
  readonly requisito = exento('Lectura de un catálogo de configuración');

  constructor(private readonly dependencias: DependenciasDeFormasConCertificador) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<FormaConCertificadorDto[]> {
    await this.dependencias.modulos.exigirActivos(operador);
    return this.dependencias.repositorio.listar();
  }
}
