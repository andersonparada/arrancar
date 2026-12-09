import { esDeUnModuloConOrigen, ReglaQueDejaAlOrigen } from './documento-con-origen.js';
import type { ReglaDeHecho } from './plan-de-hecho.js';

/** Las reglas que Contabilidad sabe aplicar, por nombre de evento. Un nombre repetido es error de programación. */
export class CatalogoDeReglas {
  private readonly porNombre = new Map<string, ReglaDeHecho>();

  constructor(reglas: readonly ReglaDeHecho[]) {
    for (const regla of reglas) {
      for (const nombre of regla.nombres) {
        if (this.porNombre.has(nombre)) throw new Error(`Dos reglas para el evento ${nombre}.`);
        this.porNombre.set(nombre, esDeUnModuloConOrigen(nombre) ? new ReglaQueDejaAlOrigen(regla) : regla);
      }
    }
  }

  de(nombre: string): ReglaDeHecho | undefined {
    return this.porNombre.get(nombre);
  }

  /** Los eventos que Contabilidad sabe contabilizar. */
  get nombres(): string[] {
    return [...this.porNombre.keys()];
  }
}
