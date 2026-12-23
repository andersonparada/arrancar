import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { tomarCandadoCompartidoDeModulos } from '../../core/cuentas/infraestructura/persistencia/candado-de-modulos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ModulosDeLaVenta } from '../aplicacion/puertos/puertos-de-descarga.js';
import { RequiereInventarios } from '../dominio/errores-de-descarga.js';

/** Vender mercadería y desactivar uno de sus módulos no pasan a la vez: quien desactiva toma el candado exclusivo. */
export class ModulosDeLaVentaEnRegistro implements ModulosDeLaVenta {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async exigirActivos({ cuentaId }: Operador): Promise<void> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    const activos = await this.modulosActivos.activosPara(cuentaId);
    if (!activos.has('cuentas-por-cobrar')) throw new ModuloNoDisponible('Ventas y cobros está desactivado.');
    if (!activos.has('inventarios')) throw new RequiereInventarios();
  }
}
