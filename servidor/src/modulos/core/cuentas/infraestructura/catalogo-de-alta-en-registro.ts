import { and, eq, ne } from 'drizzle-orm';
import { bd } from '../../base-datos/conexion.js';
import { ejecutorActual } from '../../compartido/infraestructura/ejecutor-actual.js';
import { monedas } from '../../monedas/infraestructura/persistencia/monedas.tablas.js';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import type { EstadoDeInstalacionDto } from '../aplicacion/dto/estado-de-alta.dto.js';
import type { CatalogoDeAlta, ClaveRequerida } from '../aplicacion/puertos/lecturas-de-alta.js';

/** Lo que cada módulo declara en su código: las claves requeridas y los estados de la instalación. */
export class CatalogoDeAltaEnRegistro implements CatalogoDeAlta {
  requeridas(modulosActivos: ReadonlySet<string>): ClaveRequerida[] {
    return obtenerRegistroModulos()
      .configuracionesRequeridasDe(modulosActivos)
      .map(({ clave, descripcion }) => ({ clave, descripcion }));
  }

  async estadosDeLaInstalacion(modulosActivos: ReadonlySet<string>): Promise<EstadoDeInstalacionDto[]> {
    const deModulos: EstadoDeInstalacionDto[] = [];
    for (const modulo of obtenerRegistroModulos().listar()) {
      if (modulosActivos.has(modulo.clave)) deModulos.push(...((await modulo.estadoDeLaInstalacion?.()) ?? []));
    }
    return [await this.monedas(), ...deModulos];
  }

  /** El catálogo de monedas es de toda la instalación: GTQ siempre está, así que se mira si hay alguna otra. */
  private async monedas(): Promise<EstadoDeInstalacionDto> {
    const otras = await ejecutorActual(bd)
      .select({ codigo: monedas.codigo })
      .from(monedas)
      .where(and(eq(monedas.activa, true), ne(monedas.codigo, 'GTQ')))
      .limit(1);
    return {
      clave: 'core.monedas_activas',
      descripcion: 'Hay monedas extranjeras activas, además del quetzal',
      lista: otras.length > 0,
    };
  }
}
