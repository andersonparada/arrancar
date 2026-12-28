import { FalloDeSubida } from '../../dominio/fallo-de-subida.js';
import type { AlmacenParaLeer, ObjetoDelDestino } from '../puertos/almacen-de-objetos.js';

/** Dónde se deja lo descargado. Una descarga cortada queda aparte hasta completarse. */
export interface CarpetaDeDescargas {
  bytesAMedias(nombre: string): Promise<number>;
  agregar(nombre: string, contenido: AsyncIterable<Uint8Array>): Promise<void>;
  /** Con el tamaño completo, la deja con su nombre; si no, falla. */
  terminar(nombre: string, bytes: number): Promise<string>;
}

export interface DependenciasDeDescarga {
  almacen: AlmacenParaLeer;
  carpeta: CarpetaDeDescargas;
  prefijo: string;
}

/** Trae del destino una copia y su firma, para restaurar en un servidor nuevo. */
export class DescargarCopia {
  constructor(private readonly dependencias: DependenciasDeDescarga) {}

  /** Las copias que hay, sin el prefijo del destino. */
  async listar(): Promise<ObjetoDelDestino[]> {
    const { almacen, prefijo } = this.dependencias;
    const inicio = prefijo ? `${prefijo}/` : '';
    const objetos = await almacen.listar(inicio);
    return objetos.map(({ clave, bytes }) => ({ clave: clave.slice(inicio.length), bytes }));
  }

  /** @param clave como la da `listar`, p. ej. `diarios/arrancar_….tar.age`. */
  async ejecutar(clave: string): Promise<string[]> {
    const objetos = await this.listar();
    const pedidos = objetos.filter((o) => o.clave === clave || o.clave === `${clave}.firma`);
    if (!pedidos.some((o) => o.clave === clave)) throw new FalloDeSubida('rechazo', `No existe ${clave}.`);
    const rutas: string[] = [];
    for (const objeto of pedidos) rutas.push(await this.bajar(objeto));
    return rutas;
  }

  private async bajar({ clave, bytes }: ObjetoDelDestino): Promise<string> {
    const { almacen, carpeta, prefijo } = this.dependencias;
    const nombre = clave.slice(clave.lastIndexOf('/') + 1);
    const desde = await carpeta.bytesAMedias(nombre);
    if (desde < bytes) {
      await carpeta.agregar(nombre, await almacen.leer(prefijo ? `${prefijo}/${clave}` : clave, desde));
    }
    return carpeta.terminar(nombre, bytes);
  }
}
