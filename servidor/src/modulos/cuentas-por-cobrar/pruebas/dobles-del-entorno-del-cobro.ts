import type { ConfiguracionDeCobros, EntornoDelCobro } from '../aplicacion/puertos/puertos-de-cobros.js';
import type { TratamientoDeAnticipos } from '../dominio/cobros/anticipos.js';

export class EntornoEnMemoria implements EntornoDelCobro {
  caja = false;
  bancos = true;
  general = true;
  estaInscrita = true;

  async inscrita(): Promise<boolean> {
    return this.estaInscrita;
  }

  async cajaEncendida(): Promise<boolean> {
    return this.caja;
  }

  async bancosActivo(): Promise<boolean> {
    return this.bancos;
  }

  async regimenGeneral(): Promise<boolean> {
    return this.general;
  }
}

export class ConfiguracionEnMemoria implements ConfiguracionDeCobros {
  tope = 0;
  tratamiento: TratamientoDeAnticipos = 'aviso';
  reapertura: 'avisar' | 'bloquear' = 'avisar';

  async anteUnaReapertura(): Promise<'avisar' | 'bloquear'> {
    return this.reapertura;
  }

  async topeDelDirectoCentavos(): Promise<number> {
    return this.tope;
  }

  async tratamientoDeAnticipos(): Promise<TratamientoDeAnticipos> {
    return this.tratamiento;
  }
}
