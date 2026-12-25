import { problemasDelRespaldo, type ProblemaDeRespaldo } from '../../dominio/estado-del-respaldo.js';
import type { LectorDelEstadoDelRespaldo } from '../puertos/lector-del-estado-del-respaldo.js';

export interface RespaldoParaSoporte {
  vigilado: boolean;
  alDia: boolean;
  /** Falso cuando el estado escrito no se entiende. */
  legible: boolean;
  ultimoLocal: Date | null;
  ultimoExterno: Date | null;
  problemas: ProblemaDeRespaldo[];
}

const SIN_DATOS = { ultimoLocal: null, ultimoExterno: null, problemas: [] };

export interface DependenciasDeRespaldo {
  lector: LectorDelEstadoDelRespaldo;
  ahora: () => Date;
}

/** Con todo el detalle, para quien administra el servidor. */
export class ConsultarRespaldoParaSoporte {
  constructor(private readonly dependencias: DependenciasDeRespaldo) {}

  async ejecutar(): Promise<RespaldoParaSoporte> {
    const lectura = await this.dependencias.lector.leer();
    if (!lectura.vigilado) return { ...SIN_DATOS, vigilado: false, alDia: true, legible: true };
    const { estado } = lectura;
    if (!estado) return { ...SIN_DATOS, vigilado: true, alDia: false, legible: false };
    const problemas = problemasDelRespaldo(estado, this.dependencias.ahora());
    return {
      vigilado: true,
      alDia: problemas.length === 0,
      legible: true,
      ultimoLocal: estado.local.ultima,
      ultimoExterno: estado.externa.ultima,
      problemas,
    };
  }
}
