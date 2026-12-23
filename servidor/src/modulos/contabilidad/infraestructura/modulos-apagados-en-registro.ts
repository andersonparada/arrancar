import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { tomarCandadoCompartidoDeModulos } from '../../core/cuentas/infraestructura/persistencia/candado-de-modulos.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { obtenerRegistroModulos } from '../../core/modulos-sistema/registro-global.js';
import type { ModulosApagados } from '../aplicacion/puertos/puertos-de-apertura.js';

/** Los módulos del registro que la cuenta no tiene activos. */
export class ModulosApagadosEnRegistro implements ModulosApagados {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  /** Toma el candado compartido de los módulos de la cuenta hasta el fin de la transacción: no se apaga otro a mitad. */
  async de({ cuentaId }: Operador): Promise<ReadonlyMap<string, string>> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    const activos = await this.modulosActivos.activosPara(cuentaId);
    const apagados = obtenerRegistroModulos()
      .listar()
      .filter(({ clave }) => !activos.has(clave));
    return new Map(apagados.map(({ clave, nombre }) => [clave, nombre]));
  }
}
