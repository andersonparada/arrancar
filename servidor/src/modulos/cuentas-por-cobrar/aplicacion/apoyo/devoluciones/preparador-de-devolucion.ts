import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { ControlDeLaDevolucion, exigirPermisoFueraDePlazo, type ControlPreparado } from './control-de-la-devolucion.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';
import { RevisionDeLaDevolucion, type PeticionDeDevolucion } from './revision-de-devolucion.js';

/** Lo que usa la autorización de una segunda persona para calcular, en el servidor, qué se está autorizando. */
export interface PreparadorDeDevoluciones {
  preparar(operador: Operador, pedido: PeticionDeDevolucion): Promise<ControlPreparado>;
}

export class PreparadorDeDevolucion implements PreparadorDeDevoluciones {
  private readonly revision: RevisionDeLaDevolucion;
  private readonly control: ControlDeLaDevolucion;

  constructor(
    dependencias: DependenciasDeDevolver,
    private readonly permisosDeUsuario: PermisosDeUsuario,
  ) {
    this.revision = new RevisionDeLaDevolucion(dependencias);
    this.control = new ControlDeLaDevolucion(dependencias);
  }

  /** @throws AccesoDenegado si quien la pide no puede devolver, y las reglas de la devolución. */
  async preparar(operador: Operador, pedido: PeticionDeDevolucion): Promise<ControlPreparado> {
    const permisos = await this.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    if (!tienePermiso(permisos, 'cuentas-por-cobrar.devoluciones.crear')) throw new AccesoDenegado();
    const preparado = await this.control.preparar(operador, pedido, await this.revision.revisar(operador, pedido));
    exigirPermisoFueraDePlazo(preparado, permisos);
    return preparado;
  }
}
