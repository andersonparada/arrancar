import { DATOS_PATRONALES_POR_OMISION } from '../dominio/datos-patronales.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { ActividadDeSalarioMinimo } from '../dominio/salario-minimo.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { ConsultaDeMinimo, MinimosDeLabores } from './puertos/puertos-de-labores.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';

type Cifras = Pick<LectorDeCifras, 'salarioMinimo' | 'circunscripcionDe' | 'cambiosDeSalarioMinimo'>;

/** El mínimo del día contra el que se mira el precio de una labor. */
export class MinimosDeLaLey implements MinimosDeLabores {
  constructor(
    private readonly cifras: Cifras,
    private readonly datosPatronales: Pick<RepositorioDeDatosPatronales, 'obtener'>,
  ) {}

  async diario({ actividad, departamentos, fecha }: ConsultaDeMinimo): Promise<string | null> {
    const laActividad = actividad ?? (await this.actividadDeLaEmpresa());
    let mayor: string | null = null;
    for (const departamento of new Set(departamentos)) {
      if (departamento === null) continue;
      const diario = await this.diarioDe(departamento, { actividad: laActividad, fecha });
      if (diario !== null && (mayor === null || Number(diario) > Number(mayor))) mayor = diario;
    }
    return mayor;
  }

  cambiosDespuesDe(fecha: string): Promise<string[]> {
    return this.cifras.cambiosDeSalarioMinimo(fecha);
  }

  private async actividadDeLaEmpresa(): Promise<ActividadDeSalarioMinimo> {
    return ((await this.datosPatronales.obtener()) ?? DATOS_PATRONALES_POR_OMISION).actividadPredeterminada;
  }

  private async diarioDe(
    departamento: string,
    { actividad, fecha }: { actividad: ActividadDeSalarioMinimo; fecha: string },
  ): Promise<string | null> {
    const circunscripcion = await this.cifras.circunscripcionDe(departamento, fecha);
    if (circunscripcion === null) return null;
    try {
      return (await this.cifras.salarioMinimo(actividad, circunscripcion.circunscripcion, fecha)).diario;
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
