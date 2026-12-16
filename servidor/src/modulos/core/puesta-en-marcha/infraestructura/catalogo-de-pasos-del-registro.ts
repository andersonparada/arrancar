import type { DefinicionPasoDePuestaEnMarcha } from '../../modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import type { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import type { CatalogoDePasos } from '../aplicacion/puertos/catalogo-de-pasos.js';

/** Los pasos que declaran los módulos (`puestaEnMarcha`), tomados del registro de módulos. */
export class CatalogoDePasosDelRegistro implements CatalogoDePasos {
  /** Recibe una función porque el registro se fija al arrancar la aplicación, después de armar los contextos. */
  constructor(private readonly registro: () => RegistroModulos) {}

  deLosModulos(modulosActivos: ReadonlySet<string>): readonly DefinicionPasoDePuestaEnMarcha[] {
    return this.registro()
      .listar()
      .filter((modulo) => modulosActivos.has(modulo.clave))
      .flatMap((modulo) => modulo.puestaEnMarcha ?? []);
  }
}
