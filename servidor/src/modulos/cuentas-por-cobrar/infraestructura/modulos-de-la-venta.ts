import { AccesoDenegado, RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { tomarCandadoCompartidoDeModulos } from '../../core/cuentas/infraestructura/persistencia/candado-de-modulos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ModulosDeLaCertificacion } from '../aplicacion/puertos/puertos-de-formas-con-certificador.js';
import type { ModuloDeFacturas } from '../aplicacion/puertos/puertos-de-facturas.js';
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

export class ModuloDeFacturasEnRegistro implements ModuloDeFacturas {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async exigirActivo({ cuentaId }: Operador): Promise<void> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    const activos = await this.modulosActivos.activosPara(cuentaId);
    if (!activos.has('libro-de-ventas')) throw new AccesoDenegado('En esta cuenta no se manejan ventas con factura.');
  }
}

export class ModulosDeLaCertificacionEnRegistro implements ModulosDeLaCertificacion {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async exigirActivos(operador: Operador): Promise<void> {
    if (!(await this.estanActivos(operador))) throw new RecursoNoEncontrado('La forma de venta');
  }

  async estanActivos({ cuentaId }: Operador): Promise<boolean> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    const activos = await this.modulosActivos.activosPara(cuentaId);
    return activos.has('facturacion-fel') && activos.has('libro-de-ventas');
  }
}
