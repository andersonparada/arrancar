import type { ConVigencia } from '../../dominio/vigencia.js';
import { conjuntoVigenteA, vigentesA } from '../../dominio/vigencia.js';
import type { RepositorioDeVigencias } from '../puertos/repositorio-de-vigencias.js';

/** El historial completo de una tabla de cifras de la ley: lo cargado, con sus versiones. Para la pantalla de soporte. */
export class ListarHistorialDeCifras<F extends { id: string; version: number }> {
  constructor(private readonly repositorio: RepositorioDeVigencias<F>) {}

  ejecutar(): Promise<F[]> {
    return this.repositorio.listar();
  }
}

/** Lo que rige en una fecha: de cada cifra, la vigencia más reciente que no pase de la fecha y su versión mayor. */
export class ListarCifrasVigentes<F extends ConVigencia & { id: string }> {
  constructor(
    private readonly repositorio: RepositorioDeVigencias<F>,
    private readonly llaveDe: (fila: F) => string,
  ) {}

  async ejecutar(fecha: string): Promise<F[]> {
    return vigentesA(await this.repositorio.listar(), fecha, this.llaveDe);
  }
}

/** Lo que rige en una fecha de una tabla que es un conjunto completo (la escala): la vigencia más reciente entera. */
export class ListarConjuntoVigente<F extends ConVigencia & { id: string }> {
  constructor(
    private readonly repositorio: RepositorioDeVigencias<F>,
    private readonly llaveDe: (fila: F) => string,
  ) {}

  async ejecutar(fecha: string): Promise<F[]> {
    return conjuntoVigenteA(await this.repositorio.listar(), fecha, this.llaveDe);
  }
}
