import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AvanceDeSubida, EstadoDeLaNube, RegistroDeSubidas } from '../aplicacion/puertos/registro-de-subidas.js';
import { escribirDeUnaVez } from './escribir-de-una-vez.js';
import { estadoDeLaNubeDe, textoDelEstadoDeLaNube } from './estado-de-la-nube.js';

const leerSiEsta = (ruta: string): Promise<string | null> => readFile(ruta, 'utf8').catch(() => null);

/**
 * Lo que el servicio `nube` recuerda: `recibos/<copia>` (ya subida; `respaldo` los lee para no volver a cifrar),
 * `avances/` (subidas cortadas), `nube.json` (cómo va) y `destino` (a dónde se subía).
 */
export class RegistroEnCarpeta implements RegistroDeSubidas {
  constructor(private readonly carpeta: string) {}

  /** Lo recordado vale solo para su destino: con otro, todo vuelve a estar pendiente. */
  async prepararPara(destino: string): Promise<void> {
    const huella = createHash('sha256').update(destino).digest('hex');
    const anterior = await leerSiEsta(join(this.carpeta, 'destino'));
    if (anterior !== huella) {
      for (const nombre of ['recibos', 'avances', 'nube.json']) {
        await rm(join(this.carpeta, nombre), { recursive: true, force: true });
      }
    }
    await mkdir(join(this.carpeta, 'recibos', 'mensuales'), { recursive: true, mode: 0o755 });
    await mkdir(join(this.carpeta, 'avances', 'mensuales'), { recursive: true });
    await escribirDeUnaVez(join(this.carpeta, 'destino'), huella);
  }

  estaSubida(ruta: string): Promise<boolean> {
    return access(join(this.carpeta, 'recibos', ruta)).then(
      () => true,
      () => false,
    );
  }

  async anotarSubida(ruta: string): Promise<void> {
    const recibo = join(this.carpeta, 'recibos', ruta);
    await mkdir(dirname(recibo), { recursive: true });
    await writeFile(recibo, '');
  }

  async avanceDe(ruta: string): Promise<AvanceDeSubida | null> {
    const texto = await leerSiEsta(join(this.carpeta, 'avances', ruta));
    try {
      return texto ? (JSON.parse(texto) as AvanceDeSubida) : null;
    } catch {
      return null;
    }
  }

  async guardarAvance(ruta: string, avance: AvanceDeSubida | null): Promise<void> {
    const archivo = join(this.carpeta, 'avances', ruta);
    if (!avance) return rm(archivo, { force: true });
    await escribirDeUnaVez(archivo, JSON.stringify(avance));
  }

  async leerEstado(): Promise<EstadoDeLaNube | null> {
    const texto = await leerSiEsta(join(this.carpeta, 'nube.json'));
    return texto ? estadoDeLaNubeDe(texto) : null;
  }

  publicarEstado(estado: EstadoDeLaNube): Promise<void> {
    return escribirDeUnaVez(join(this.carpeta, 'nube.json'), textoDelEstadoDeLaNube(estado));
  }
}
