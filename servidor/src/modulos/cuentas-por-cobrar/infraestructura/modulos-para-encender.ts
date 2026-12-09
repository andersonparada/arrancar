import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { tomarCandadoCompartidoDeModulos } from '../../core/cuentas/infraestructura/persistencia/candado-de-modulos.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ModulosParaEncender } from '../aplicacion/funciones/revisor-al-encender.js';

/** Qué módulos tiene activos la cuenta de la empresa, según el registro. */
export class ModulosParaEncenderEnRegistro implements ModulosParaEncender {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  /** Toma el candado compartido de los módulos de la cuenta hasta el fin de la transacción: Bancos no se apaga a mitad. */
  async bancosActivo({ cuentaId }: Operador): Promise<boolean> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    return (await this.modulosActivos.activosPara(cuentaId)).has('bancos');
  }
}
