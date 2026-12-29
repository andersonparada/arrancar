import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LectorDeConfiguracion } from '../../../core/configuracion/aplicacion/lector-de-configuracion.js';
import type { CertificadorFel } from '../../aplicacion/puertos/certificador-fel.js';
import type { CertificadoresDisponibles } from '../../aplicacion/puertos/servicios-de-conexion.js';

export class CertificadoresDeLaInstalacion implements CertificadoresDisponibles {
  constructor(
    private readonly programados: ReadonlyMap<string, CertificadorFel>,
    private readonly lector: Pick<LectorDeConfiguracion, 'obtener'>,
  ) {}

  /** Sin una lista escrita por la instalación valen todos: agregar un certificador no pide configurar nada. */
  async habilitados(operador: Operador): Promise<CertificadorFel[]> {
    const clave = 'facturacion-fel.certificadores.habilitados';
    const claves = await this.lector.obtener<string[] | null>(clave, operador);
    if (claves === null) return [...this.programados.values()];
    return claves.flatMap((una) => this.programados.get(una) ?? []);
  }

  de(clave: string): CertificadorFel | null {
    return this.programados.get(clave) ?? null;
  }

  segundosDeEspera(operador: Operador): Promise<number> {
    return this.lector.obtener<number>('facturacion-fel.envio.segundos_de_espera', operador);
  }
}
