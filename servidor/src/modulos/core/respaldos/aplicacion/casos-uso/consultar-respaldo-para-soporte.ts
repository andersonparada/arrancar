import {
  copiasQueSeVigilan,
  problemasDelRespaldo,
  type EstadoDelRespaldo,
  type ProblemaDeRespaldo,
} from '../../dominio/estado-del-respaldo.js';
import type { LectorDelEstadoDelRespaldo } from '../puertos/lector-del-estado-del-respaldo.js';

export interface RespaldoParaSoporte {
  vigilado: boolean;
  alDia: boolean;
  /** Falso cuando el estado escrito no se entiende. */
  legible: boolean;
  ultimoLocal: Date | null;
  /** Ausente si la carpeta externa no se vigila porque la copia sale por la nube. */
  ultimoExterno?: Date | null;
  /** Ausente si esta instalación no sube a la nube. */
  ultimoNube?: Date | null;
  problemas: ProblemaDeRespaldo[];
}

const SIN_DATOS = { ultimoLocal: null, ultimoExterno: null, problemas: [] };

export interface DependenciasDeRespaldo {
  lector: LectorDelEstadoDelRespaldo;
  ahora: () => Date;
}

function fechasDe(estado: EstadoDelRespaldo) {
  const vigiladas = copiasQueSeVigilan(estado);
  return {
    ultimoLocal: estado.local.ultima,
    ...(vigiladas.includes('externa') && { ultimoExterno: estado.externa.ultima }),
    ...(estado.nube && { ultimoNube: estado.nube.ultima }),
  };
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
      ...fechasDe(estado),
      problemas,
    };
  }
}
