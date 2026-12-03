import { VersionDePlantillaDesactualizada } from '../aplicacion/formatos-de-cheque/errores-de-plantillas.js';
import type {
  RepositorioDePlantillasDeCheque,
  UsoPorVersion,
} from '../aplicacion/puertos/repositorio-de-plantillas-de-cheque.js';
import { huellaDelFormato } from '../dominio/formatos-de-cheque/huella-del-formato.js';
import { plantillasDeFabrica } from '../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import type {
  NuevaVersionDePlantilla,
  VersionDePlantilla,
} from '../dominio/formatos-de-cheque/version-de-plantilla.js';

/** Las bases de cheque en memoria; arranca con las cuatro de la semilla (versión 1), como la migración. */
export class PlantillasDeChequeEnMemoria implements RepositorioDePlantillasDeCheque {
  private readonly historia: VersionDePlantilla[] = [];
  /** El uso que las pruebas quieran que informe la «función» de la base. */
  usos: UsoPorVersion[] = [];

  constructor(conSemilla = true) {
    if (!conSemilla) return;
    for (const { clave, nombre, descripcion, formato } of plantillasDeFabrica()) {
      const huella = huellaDelFormato(formato);
      const base = { clave, numero: 1, accion: 'publicar' as const, nombre, descripcion, formato, huella };
      this.historia.push({ ...base, activa: true, motivo: null, creadaEn: new Date(), creadaPor: null });
    }
  }

  async existe(clave: string): Promise<boolean> {
    return this.historia.some((version) => version.clave === clave);
  }

  async ultimaVersion(clave: string): Promise<VersionDePlantilla | null> {
    return (await this.versiones(clave))[0] ?? null;
  }

  async ultimasVersiones(): Promise<VersionDePlantilla[]> {
    const claves = [...new Set(this.historia.map((version) => version.clave))].sort();
    return Promise.all(claves.map(async (clave) => (await this.ultimaVersion(clave))!));
  }

  async versiones(clave: string): Promise<VersionDePlantilla[]> {
    return this.historia.filter((version) => version.clave === clave).sort((a, b) => b.numero - a.numero);
  }

  async version(clave: string, numero: number): Promise<VersionDePlantilla | null> {
    return this.historia.find((version) => version.clave === clave && version.numero === numero) ?? null;
  }

  async agregarBase(): Promise<void> {
    // La base existe por tener versiones: no hay nada más que guardar.
  }

  async agregarVersion(version: NuevaVersionDePlantilla): Promise<void> {
    if (await this.version(version.clave, version.numero)) throw new VersionDePlantillaDesactualizada();
    this.historia.push({ ...version, creadaEn: new Date(), creadaPor: 'soporte-de-prueba' });
  }

  async usoDeLasVersiones(): Promise<UsoPorVersion[]> {
    return this.usos;
  }
}
