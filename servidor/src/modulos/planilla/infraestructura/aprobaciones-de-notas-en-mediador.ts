import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AprobacionesDeNotas } from '../aplicacion/puertos/puertos-de-retenciones.js';

/** La pregunta a Bancos sobre su control de aprobación de las notas de débito; solo se hace con Bancos activo. */
export class AprobacionesDeNotasEnMediador implements AprobacionesDeNotas {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async encendidas(operador: Operador): Promise<boolean> {
    if (!(await this.modulosActivos.activosPara(operador.cuentaId)).has('bancos')) return false;
    return (await mediador.enviar(operador, 'bancos.control_de_aprobacion', { tipo: 'nota_de_debito' })).encendida;
  }
}
