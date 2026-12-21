import { and, eq, ne } from 'drizzle-orm';
import { bd } from '../../base-datos/conexion.js';
import { ejecutorActual } from '../../compartido/infraestructura/ejecutor-actual.js';
import { monedas } from '../../monedas/infraestructura/persistencia/monedas.tablas.js';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import type { EstadoDeInstalacionDto } from '../aplicacion/dto/estado-de-alta.dto.js';
import {
  FalloDeEstadoDeModulo,
  type CatalogoDeAlta,
  type ClaveRequerida,
} from '../aplicacion/puertos/lecturas-de-alta.js';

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
      if (!modulosActivos.has(modulo.clave)) continue;
      deModulos.push(...(await conAviso(modulo.clave, async () => (await modulo.estadoDeLaInstalacion?.()) ?? [])));
    }
    return [await conAviso('core', () => this.monedas()), ...deModulos];
  }

  /** Informativo: trabajar solo en quetzales es un estado completo. GTQ siempre está activa, así que se cuentan las otras. */
  private async monedas(): Promise<EstadoDeInstalacionDto> {
    const otras = await ejecutorActual(bd)
      .select({ codigo: monedas.codigo })
      .from(monedas)
      .where(and(eq(monedas.activa, true), ne(monedas.codigo, 'GTQ')));
    return {
      clave: 'core.monedas_activas',
      descripcion: descripcionDeMonedas(otras.length),
      tipo: 'informativo',
      lista: true,
    };
  }
}

function descripcionDeMonedas(extranjeras: number): string {
  if (extranjeras === 0) return 'Solo quetzales';
  const plural = extranjeras === 1 ? 'moneda extranjera activa' : 'monedas extranjeras activas';
  return `Quetzales y ${extranjeras} ${plural}`;
}

/** Si el trabajo falla, lanza el error con la clave del módulo para que quede en el registro. */
async function conAviso<T>(modulo: string, trabajo: () => Promise<T>): Promise<T> {
  try {
    return await trabajo();
  } catch (error) {
    throw new FalloDeEstadoDeModulo(modulo, error);
  }
}
