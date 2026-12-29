import type { DespertadorDelEnvio } from '../puertos/despertador-del-envio.js';
import type { ColaDeSolicitudes, Tomada } from '../puertos/repositorio-del-envio.js';
import type { CortePorCertificador } from './corte-por-certificador.js';
import type { Atendida } from './procesar-solicitud.js';

export const LLAMADAS_A_LA_VEZ = 4;
export const LLAMADAS_POR_EMPRESA = 2;
const INTERVALO_EN_MS = 30_000;
const ESPERA_AL_APAGAR_EN_MS = 20_000;

export interface DependenciasDelTrabajador {
  cola: ColaDeSolicitudes;
  procesar: { ejecutar(tomada: Tomada): Promise<Atendida> };
  corte: CortePorCertificador;
  /** Los certificadores a los que esta instalación no puede mandar nada. */
  bloqueados: () => readonly string[];
  /** Cuánto dura un turno: más que la espera total de una solicitud. */
  segundosDeTurno: () => Promise<number>;
  alFallar: (error: unknown) => void;
  intervaloEnMs?: number;
}

/**
 * El trabajador del envío, dentro del proceso de la API: toma lo que toca, hasta su cupo, y vuelve a mirar cada 30
 * segundos o en cuanto algo se encola o termina.
 */
export class TrabajadorFel implements DespertadorDelEnvio {
  private readonly enCurso = new Set<Promise<void>>();
  private temporizador: NodeJS.Timeout | null = null;
  private tomando: Promise<void> | null = null;
  private otraVez = false;
  private detenido = true;

  constructor(private readonly dependencias: DependenciasDelTrabajador) {}

  iniciar(): void {
    this.detenido = false;
    this.despertar();
  }

  despertar(): void {
    if (this.detenido) return;
    if (this.tomando) {
      this.otraVez = true;
      return;
    }
    this.tomando = this.tomar().finally(() => this.programar());
  }

  /** Deja de tomar y espera un rato a lo que está en curso; lo que no termine vence y queda incierto. */
  async detener(): Promise<void> {
    this.detenido = true;
    if (this.temporizador) clearTimeout(this.temporizador);
    const limite = new Promise<void>((resolver) => setTimeout(resolver, ESPERA_AL_APAGAR_EN_MS).unref());
    await Promise.race([this.terminar(), limite]);
  }

  /** Espera a lo que ya se había tomado. */
  async terminar(): Promise<void> {
    await this.tomando;
    for (const uno of this.enCurso) await uno;
  }

  private programar(): void {
    this.tomando = null;
    if (this.detenido) return;
    if (this.temporizador) clearTimeout(this.temporizador);
    const espera = this.otraVez ? 0 : (this.dependencias.intervaloEnMs ?? INTERVALO_EN_MS);
    this.otraVez = false;
    this.temporizador = setTimeout(() => this.despertar(), espera);
    this.temporizador.unref();
  }

  private async tomar(): Promise<void> {
    const { cola, corte, bloqueados, segundosDeTurno, alFallar } = this.dependencias;
    const limite = LLAMADAS_A_LA_VEZ - this.enCurso.size;
    if (limite <= 0) return;
    try {
      await cola.vencer();
      const pausados = [...bloqueados(), ...corte.cortados()];
      const segundos = await segundosDeTurno();
      const tomadas = await cola.tomar({ limite, segundos, porEmpresa: LLAMADAS_POR_EMPRESA, pausados });
      for (const tomada of tomadas) this.atender(tomada);
    } catch (error) {
      alFallar(error);
    }
  }

  private atender(tomada: Tomada): void {
    const { procesar, corte, alFallar } = this.dependencias;
    const trabajo = procesar
      .ejecutar(tomada)
      .then(({ certificador, fallo }) => {
        if (certificador) corte.anotar(certificador, fallo);
      })
      .catch(alFallar)
      .finally(() => {
        this.enCurso.delete(trabajo);
        // Quedó libre un cupo, y lo recién certificado está por entregarse.
        this.despertar();
      });
    this.enCurso.add(trabajo);
  }
}
