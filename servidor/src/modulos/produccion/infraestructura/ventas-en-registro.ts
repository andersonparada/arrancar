import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { VentasParaRecetas } from '../aplicacion/puertos/ventas-para-recetas.js';

export class VentasEnRegistro implements VentasParaRecetas {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('cuentas-por-cobrar');
  }
}
