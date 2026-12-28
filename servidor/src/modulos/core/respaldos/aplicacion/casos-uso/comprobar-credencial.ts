import type { AlmacenDeObjetos, AlmacenParaLeer } from '../puertos/almacen-de-objetos.js';

export interface DependenciasDeComprobacion {
  almacen: AlmacenDeObjetos & AlmacenParaLeer & { borrar(clave: string): Promise<void> };
  prefijo: string;
}

/**
 * Qué deja hacer la credencial con la que sube el servidor. Lo sano es que solo pueda agregar: quien tome el servidor
 * no debe poder leer ni borrar las copias.
 */
export class ComprobarCredencial {
  constructor(private readonly dependencias: DependenciasDeComprobacion) {}

  async ejecutar(): Promise<{ agregar: boolean; listar: boolean; leer: boolean; borrar: boolean }> {
    const { almacen, prefijo } = this.dependencias;
    const clave = `${prefijo ? `${prefijo}/` : ''}comprobacion/prueba.txt`;
    const agregar = await this.puede(() => almacen.subir(clave, Buffer.from('prueba de Arrancar\n')));
    return {
      agregar,
      listar: await this.puede(() => almacen.listar(clave)),
      leer: await this.puede(() => almacen.leer(clave, 0)),
      borrar: await this.puede(() => almacen.borrar(clave)),
    };
  }

  private async puede(accion: () => Promise<unknown>): Promise<boolean> {
    try {
      await accion();
      return true;
    } catch {
      return false;
    }
  }
}
