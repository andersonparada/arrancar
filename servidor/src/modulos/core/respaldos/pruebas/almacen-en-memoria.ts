import type {
  AlmacenDeObjetos,
  AlmacenParaLeer,
  ObjetoDelDestino,
  SubidaPorPartes,
} from '../aplicacion/puertos/almacen-de-objetos.js';
import { FalloDeSubida } from '../dominio/fallo-de-subida.js';
import { etiquetaDePartes, md5 } from '../dominio/partes.js';

/** Doble del destino, con sus cortes y daños. */
export class AlmacenEnMemoria implements AlmacenDeObjetos, AlmacenParaLeer {
  objetos = new Map<string, Buffer>();
  fallos = new Map<string, Error>();
  partesRecibidas = 0;
  subidasEmpezadas = 0;
  cortarDespuesDe: number | null = null;
  danar = false;
  leidoDesde: number[] = [];
  private partes = new Map<string, Buffer[]>();

  contenidoDe(clave: string): string | undefined {
    return this.objetos.get(clave)?.toString();
  }

  private recibir(clave: string, datos: Buffer): Buffer {
    const fallo = this.fallos.get(clave);
    if (fallo) throw fallo;
    return this.danar ? Buffer.concat([datos, Buffer.from('!')]) : datos;
  }

  async subir(clave: string, datos: Buffer): Promise<string> {
    const recibido = this.recibir(clave, datos);
    this.objetos.set(clave, recibido);
    return md5(recibido);
  }

  async empezar(clave: string): Promise<SubidaPorPartes> {
    this.recibir(clave, Buffer.alloc(0));
    this.subidasEmpezadas += 1;
    const id = String(this.subidasEmpezadas);
    this.partes.set(id, []);
    return { clave, id };
  }

  async subirParte({ clave, id }: SubidaPorPartes, numero: number, datos: Buffer): Promise<string> {
    if (this.partesRecibidas === this.cortarDespuesDe) throw new FalloDeSubida('red', 'se cortó');
    const recibido = this.recibir(clave, datos);
    this.partesRecibidas += 1;
    this.partes.get(id)![numero - 1] = Buffer.from(recibido);
    return md5(recibido);
  }

  async completar({ clave, id }: SubidaPorPartes, etiquetas: string[]): Promise<string> {
    const partes = this.partes.get(id)!;
    this.objetos.set(clave, Buffer.concat(partes));
    return etiquetaDePartes(etiquetas);
  }

  async listar(prefijo: string): Promise<ObjetoDelDestino[]> {
    return [...this.objetos]
      .filter(([clave]) => clave.startsWith(prefijo))
      .map(([clave, datos]) => ({ clave, bytes: datos.length }));
  }

  async leer(clave: string, desde: number): Promise<AsyncIterable<Uint8Array>> {
    this.leidoDesde.push(desde);
    const resto = this.objetos.get(clave)!.subarray(desde);
    return (async function* () {
      yield resto;
    })();
  }
}
