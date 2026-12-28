import type { LectorDeConfiguracion } from '../../configuracion/aplicacion/lector-de-configuracion.js';
import { DESTINO_INSTALACION } from '../../configuracion/dominio/destino.js';
import type { AjustesDeVigilancia } from '../aplicacion/puertos/medidores.js';
import { CLAVES_DE_VIGILANCIA } from '../configuracion.js';
import type { UmbralesDeVigilancia } from '../dominio/avisos-del-servidor.js';

/** Los umbrales de esta instalación. */
export class AjustesEnConfiguracion implements AjustesDeVigilancia {
  constructor(private readonly lector: LectorDeConfiguracion) {}

  async umbrales(): Promise<UmbralesDeVigilancia> {
    const valores = await this.lector.obtenerVarias<number>(Object.values(CLAVES_DE_VIGILANCIA), DESTINO_INSTALACION);
    const de = (clave: keyof typeof CLAVES_DE_VIGILANCIA) => valores.get(CLAVES_DE_VIGILANCIA[clave])!;
    return {
      discoAvisoPorcentaje: de('discoAvisoPorcentaje'),
      discoUrgentePorcentaje: de('discoUrgentePorcentaje'),
      certificadoDias: de('certificadoDias'),
      relojMinutos: de('relojMinutos'),
    };
  }
}
