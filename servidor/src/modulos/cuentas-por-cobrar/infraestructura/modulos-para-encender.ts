import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ModulosParaEncender } from '../aplicacion/funciones/revisor-al-encender.js';

/** Qué módulos tiene activos la cuenta de la empresa, según el registro. */
export class ModulosParaEncenderEnRegistro implements ModulosParaEncender {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async bancosActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('bancos');
  }
}
