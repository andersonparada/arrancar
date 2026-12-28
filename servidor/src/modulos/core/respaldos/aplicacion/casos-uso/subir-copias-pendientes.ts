import { ordenDeSubida, type CopiaCifrada } from '../../dominio/copia-cifrada.js';
import { AFECTAN_A_TODAS, motivoDe } from '../../dominio/fallo-de-subida.js';
import type { OrigenDeCopias } from '../puertos/origen-de-copias.js';
import type { EstadoDeLaNube, RegistroDeSubidas } from '../puertos/registro-de-subidas.js';
import type { SubirCopia } from './subir-copia.js';

export interface DependenciasDePendientes {
  origen: OrigenDeCopias;
  registro: RegistroDeSubidas;
  subirCopia: SubirCopia;
  horasPermitidas: number;
  ahora: () => Date;
  avisar: (mensaje: string) => void;
}

const masNueva = (actual: Date | null, fecha: Date): Date => (actual && actual > fecha ? actual : fecha);

/** Un intento: sube lo que falte y deja escrito cómo quedó, para que la aplicación avise. */
export class SubirCopiasPendientes {
  constructor(private readonly dependencias: DependenciasDePendientes) {}

  /** Verdadero si no quedó nada pendiente. */
  async ejecutar(): Promise<boolean> {
    const { registro, horasPermitidas } = this.dependencias;
    const anterior = await registro.leerEstado();
    const estado: EstadoDeLaNube = {
      horasPermitidas,
      ultimaCopiaSubida: anterior?.ultimaCopiaSubida ?? null,
      error: anterior?.error ?? null,
    };
    // Antes de empezar: aunque la subida tarde horas, la aplicación ya sabe que el servicio está.
    await registro.publicarEstado(estado);
    const fallo = await this.subirTodas(estado);
    estado.error = fallo;
    await registro.publicarEstado(estado);
    return !fallo;
  }

  private async subirTodas(estado: EstadoDeLaNube): Promise<EstadoDeLaNube['error']> {
    let fallo: EstadoDeLaNube['error'] = null;
    try {
      for (const copia of ordenDeSubida(await this.dependencias.origen.listar())) {
        if (await this.dependencias.registro.estaSubida(copia.ruta)) continue;
        const propio = await this.intentar(copia, estado);
        fallo ??= propio;
        if (propio && AFECTAN_A_TODAS.includes(propio.motivo)) break;
      }
    } catch (error) {
      return this.anotar(error);
    }
    return fallo;
  }

  private async intentar(copia: CopiaCifrada, estado: EstadoDeLaNube): Promise<EstadoDeLaNube['error']> {
    const { subirCopia, registro, avisar } = this.dependencias;
    try {
      await subirCopia.ejecutar(copia);
    } catch (error) {
      return this.anotar(error);
    }
    await registro.anotarSubida(copia.ruta);
    estado.ultimaCopiaSubida = masNueva(estado.ultimaCopiaSubida, copia.fecha);
    await registro.publicarEstado(estado);
    avisar(`Copia subida y comprobada: ${copia.ruta}`);
    return null;
  }

  private anotar(error: unknown): NonNullable<EstadoDeLaNube['error']> {
    const { avisar, ahora } = this.dependencias;
    avisar(`ERROR: no se pudo subir (${motivoDe(error)}): ${error instanceof Error ? error.message : String(error)}`);
    return { en: ahora(), motivo: motivoDe(error) };
  }
}
