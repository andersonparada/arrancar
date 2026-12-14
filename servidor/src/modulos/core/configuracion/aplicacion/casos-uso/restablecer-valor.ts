import type { NivelConfiguracion } from '../../../modulos-sistema/definicion-modulo.js';
import { definicionDeLaVariable } from '../definicion-de-la-variable.js';
import type { Alcance } from '../dto/variable.dto.js';
import type { CatalogoDeVariables } from '../puertos/catalogo-de-variables.js';
import type { RepositorioConfiguraciones } from '../puertos/repositorio-configuraciones.js';
import type { RastroDeConfiguracion } from '../rastro-de-configuracion.js';

interface Dependencias {
  repositorio: RepositorioConfiguraciones;
  catalogo: CatalogoDeVariables;
  rastro: RastroDeConfiguracion;
}

export interface ValorARestablecer extends Alcance {
  clave: string;
  nivel: NivelConfiguracion;
  /** Quien lo hace y por qué: obligatorios si la variable es `auditada`. */
  usuarioId?: string;
  motivo?: string;
}

/** Quita el valor del nivel para que vuelva a heredar del nivel superior. */
export class RestablecerValor {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si la variable no existe entre las de los módulos activos.
   * @throws MotivoDeConfiguracionRequerido si la variable es auditada y no se da el motivo.
   */
  async ejecutar({ destino, modulosActivos, clave, nivel, usuarioId, motivo }: ValorARestablecer): Promise<void> {
    const definicion = definicionDeLaVariable(this.dependencias.catalogo, clave, modulosActivos);
    const cambio = { definicion, destino, nivel, valorNuevo: null, usuarioId, motivo };
    await this.dependencias.rastro.aplicar(cambio, () => this.dependencias.repositorio.eliminar(nivel, destino, clave));
  }
}
