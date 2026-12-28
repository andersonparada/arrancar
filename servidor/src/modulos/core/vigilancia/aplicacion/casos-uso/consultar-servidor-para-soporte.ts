import { avisosDelServidor, type AvisoDelServidor } from '../../dominio/avisos-del-servidor.js';
import type { AjustesDeVigilancia, LectorDelCertificado, MedidorDeDisco } from '../puertos/medidores.js';

export interface EstadoDelServidor {
  /** Falso en desarrollo, en las pruebas y en la demo: no se avisa nada. */
  vigilado: boolean;
  version: string | null;
  avisos: AvisoDelServidor[];
}

export interface DependenciasDeVigilancia {
  vigilado: boolean;
  version: string | null;
  disco: MedidorDeDisco;
  certificado: LectorDelCertificado;
  ajustes: AjustesDeVigilancia;
  ahora: () => Date;
}

/** Todos los avisos del servidor, para quien lo administra. */
export class ConsultarServidorParaSoporte {
  constructor(private readonly dependencias: DependenciasDeVigilancia) {}

  async ejecutar(horaDelAparato: Date | null): Promise<EstadoDelServidor> {
    const { vigilado, version, disco, certificado, ajustes, ahora } = this.dependencias;
    if (!vigilado) return { vigilado, version, avisos: [] };
    // La hora se toma antes de medir: leer el certificado puede tardar y no cuenta como desvío del reloj.
    const instante = ahora();
    const mediciones = { disco: await disco.medir(), certificado: await certificado.leer(), horaDelAparato };
    return { vigilado, version, avisos: avisosDelServidor(mediciones, await ajustes.umbrales(), instante) };
  }
}
