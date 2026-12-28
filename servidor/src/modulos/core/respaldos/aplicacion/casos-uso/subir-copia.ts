import { claveEnDestino, type CopiaCifrada } from '../../dominio/copia-cifrada.js';
import { FalloDeSubida, motivoDe } from '../../dominio/fallo-de-subida.js';
import { etiquetaDePartes, md5, tamanoDeParte } from '../../dominio/partes.js';
import type { AlmacenDeObjetos, SubidaPorPartes } from '../puertos/almacen-de-objetos.js';
import type { OrigenDeCopias } from '../puertos/origen-de-copias.js';
import type { AvanceDeSubida, RegistroDeSubidas } from '../puertos/registro-de-subidas.js';

export interface DependenciasDeSubida {
  origen: OrigenDeCopias;
  almacen: AlmacenDeObjetos;
  registro: RegistroDeSubidas;
  prefijo: string;
  parteMinima?: number;
  avisar?: (mensaje: string) => void;
}

function comprobar(recibida: string, esperada: string, clave: string): void {
  if (recibida !== esperada) throw new FalloDeSubida('comprobacion', `El destino no recibió igual ${clave}.`);
}

/** Sube una copia y su firma, y comprueba con las etiquetas que llegaron completas, sin tener que leerlas. */
export class SubirCopia {
  constructor(private readonly dependencias: DependenciasDeSubida) {}

  async ejecutar(copia: CopiaCifrada): Promise<void> {
    const clave = claveEnDestino(this.dependencias.prefijo, copia.ruta);
    const firma = await this.dependencias.origen.firmaDe(copia.ruta);
    // La firma va antes: en el destino nunca queda una copia completa sin ella.
    if (firma) await this.entera(`${clave}.firma`, firma);
    const parte = tamanoDeParte(copia.bytes, this.dependencias.parteMinima);
    if (copia.bytes > parte) return this.porPartes(copia, clave, parte);
    const datos = await this.dependencias.origen.leer(copia.ruta, { desde: 0, longitud: copia.bytes });
    await this.entera(clave, datos);
  }

  private async entera(clave: string, datos: Buffer): Promise<void> {
    comprobar(await this.dependencias.almacen.subir(clave, datos), md5(datos), clave);
  }

  private async porPartes(copia: CopiaCifrada, clave: string, parte: number): Promise<void> {
    const avance = await this.avanceVigente(copia, clave, parte);
    const subida = { clave, id: avance.id };
    const llegadas = avance.etiquetas.length;
    if (llegadas > 0) this.dependencias.avisar?.(`Se retoma ${copia.ruta}: ${llegadas} partes ya estaban allá.`);
    try {
      await this.subirLoQueFalta(copia, subida, avance);
      const final = await this.dependencias.almacen.completar(subida, avance.etiquetas);
      comprobar(final, etiquetaDePartes(avance.etiquetas), clave);
    } catch (error) {
      // Lo que el destino olvidó o no cuadra no se puede seguir: el próximo intento empieza de nuevo.
      if (['vencida', 'comprobacion'].includes(motivoDe(error))) await this.olvidar(copia);
      throw error;
    }
    await this.olvidar(copia);
  }

  private olvidar(copia: CopiaCifrada): Promise<void> {
    return this.dependencias.registro.guardarAvance(copia.ruta, null);
  }

  private async avanceVigente(copia: CopiaCifrada, clave: string, parte: number): Promise<AvanceDeSubida> {
    const anterior = await this.dependencias.registro.avanceDe(copia.ruta);
    if (anterior && (await this.coincide(copia, anterior, parte))) return anterior;
    const { id } = await this.dependencias.almacen.empezar(clave);
    return { id, tamanoDeParte: parte, etiquetas: [] };
  }

  /** La copia pudo cifrarse de nuevo (mismo nombre y tamaño, otros bytes): se compara lo ya enviado. */
  private async coincide(copia: CopiaCifrada, avance: AvanceDeSubida, parte: number): Promise<boolean> {
    if (avance.tamanoDeParte !== parte) return false;
    for (const [indice, etiqueta] of avance.etiquetas.entries()) {
      if (md5(await this.leerParte(copia, indice, parte)) !== etiqueta) return false;
    }
    return true;
  }

  private leerParte(copia: CopiaCifrada, indice: number, parte: number): Promise<Buffer> {
    const desde = indice * parte;
    return this.dependencias.origen.leer(copia.ruta, { desde, longitud: Math.min(parte, copia.bytes - desde) });
  }

  private async subirLoQueFalta(copia: CopiaCifrada, subida: SubidaPorPartes, avance: AvanceDeSubida): Promise<void> {
    const total = Math.ceil(copia.bytes / avance.tamanoDeParte);
    for (let indice = avance.etiquetas.length; indice < total; indice += 1) {
      const datos = await this.leerParte(copia, indice, avance.tamanoDeParte);
      const etiqueta = await this.dependencias.almacen.subirParte(subida, indice + 1, datos);
      comprobar(etiqueta, md5(datos), subida.clave);
      avance.etiquetas.push(etiqueta);
      await this.dependencias.registro.guardarAvance(copia.ruta, avance);
    }
  }
}
