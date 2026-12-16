import type { LectorDeConfiguracion } from '../../configuracion/aplicacion/lector-de-configuracion.js';
import { DESTINO_INSTALACION } from '../../configuracion/dominio/destino.js';
import type { ValoresDeInstalacionParaAlta } from '../aplicacion/puertos/lecturas-de-alta.js';

const CLAVE_DE_LA_GUIA = 'core.ayuda.guia_de_alta';

const tieneValor = (valor: unknown): boolean => valor !== null && valor !== undefined && valor !== '';

/** El nivel instalación (valores guardados, archivo de instalación y predeterminado) por el lector de configuración. */
export class ValoresDeInstalacionEnConfiguracion implements ValoresDeInstalacionParaAlta {
  constructor(private readonly lector: LectorDeConfiguracion) {}

  guiaActiva(): Promise<boolean> {
    return this.lector.obtener<boolean>(CLAVE_DE_LA_GUIA, DESTINO_INSTALACION);
  }

  async definidasEnLaInstalacion(claves: readonly string[]): Promise<Set<string>> {
    const definidas = new Set<string>();
    for (const clave of claves) {
      if (tieneValor(await this.lector.obtener<unknown>(clave, DESTINO_INSTALACION))) definidas.add(clave);
    }
    return definidas;
  }
}
