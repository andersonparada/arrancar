import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { VentasParaRecetas } from '../aplicacion/puertos/ventas-para-recetas.js';

export class VentasEnRegistro implements VentasParaRecetas {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('cuentas-por-cobrar');
  }

  async cambiarDescarga(
    operador: Operador,
    cambio: { articuloId: string; descarga: 'existencia' | 'receta'; aplicar: boolean },
  ): Promise<string[]> {
    if (!(await this.estaActivo(operador))) return [];
    return (await mediador.enviar(operador, 'cuentas-por-cobrar.cambiar_descarga_de_producto', cambio)).productos;
  }
}
