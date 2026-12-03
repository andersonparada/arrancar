import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import type { ValoresDeSesionDeModulos } from '../aplicacion/puertos/contextos-vecinos.js';

/**
 * Pide a cada módulo activo sus valores de sesión, **dentro de una unidad de trabajo** con la empresa activa: así
 * cada módulo lee con la seguridad por filas de esa empresa y nunca ve los datos de otra. Lee el registro al
 * consultar: los módulos se registran después de armar las rutas.
 */
export class ValoresDeSesionEnRegistro implements ValoresDeSesionDeModulos {
  constructor(private readonly unidadDeTrabajo: UnidadDeTrabajo) {}

  async valores(contexto: ContextoEmpresa, modulosActivos: ReadonlySet<string>): Promise<Record<string, unknown>> {
    const aportan = obtenerRegistroModulos()
      .listar()
      .filter((modulo) => modulosActivos.has(modulo.clave) && modulo.valoresDeSesion);
    if (aportan.length === 0) return {};
    return this.unidadDeTrabajo.ejecutar(contexto, async () => {
      const valores: Record<string, unknown> = {};
      for (const modulo of aportan) Object.assign(valores, await modulo.valoresDeSesion?.(contexto));
      return valores;
    });
  }
}
