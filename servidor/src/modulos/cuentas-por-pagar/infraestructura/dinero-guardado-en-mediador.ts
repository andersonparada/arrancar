import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import type {
  DevolucionDeProveedor,
  SalidaParaProveedor,
} from '../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DineroGuardadoDeVentas } from '../aplicacion/puertos/puertos-del-dinero-guardado.js';

/** Las órdenes a quien guarda el efectivo de las ventas van por el mediador: este módulo no lo importa. */
export class DineroGuardadoEnMediador implements DineroGuardadoDeVentas {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async estaDisponible({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('cuentas-por-cobrar');
  }

  async sacar(operador: Operador, salida: SalidaParaProveedor): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.sacar_para_proveedor', salida);
  }

  async devolver(operador: Operador, devolucion: DevolucionDeProveedor): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.devolver_de_proveedor', devolucion);
  }
}
