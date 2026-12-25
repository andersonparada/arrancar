import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { LibroDeVentasDeLaCuenta } from '../aplicacion/puertos/puertos-de-la-revision-de-directos.js';

export class LibroDeVentasActivoEnRegistro implements LibroDeVentasDeLaCuenta {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('libro-de-ventas');
  }
}
