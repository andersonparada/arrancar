import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { PuertaDeAprobacion } from '../aplicacion/puerta-de-aprobacion.js';
import type { ConsultasDeAcumulado } from '../aplicacion/puertos/consultas-de-acumulado.js';
import type { PoliticaDeAprobaciones } from '../aplicacion/puertos/politica-de-aprobaciones.js';
import type { ReglasDeAprobacion } from '../dominio/aprobaciones/evaluador-de-aprobacion.js';
import { NivelesDeAprobacion } from '../dominio/aprobaciones/niveles-de-aprobacion.js';

/** Las reglas de las variables por omisión: ningún tipo pasa por aprobación. */
export const REGLAS_SIN_APROBACIONES: ReglasDeAprobacion = {
  cheques: false,
  notasDeDebito: false,
  transferencias: false,
  niveles: NivelesDeAprobacion.desde([{ desdeCentavos: 0, aprobadores: 1 }]),
  acumularPor: 'dia',
};

/** Las reglas que la prueba fije, sin leer configuración. */
export class PoliticaDeAprobacionesFija implements PoliticaDeAprobaciones {
  constructor(private reglasFijas: ReglasDeAprobacion = REGLAS_SIN_APROBACIONES) {}

  cambiar(cambios: Partial<ReglasDeAprobacion>): void {
    this.reglasFijas = { ...this.reglasFijas, ...cambios };
  }

  reglas(_operador: Operador): Promise<ReglasDeAprobacion> {
    return Promise.resolve(this.reglasFijas);
  }

  diasSinReferencia(_operador: Operador): Promise<number> {
    return Promise.resolve(3);
  }
}

/** Lo ya pagado o pedido que la prueba diga (en centavos); lo que se le pregunta queda en `preguntas`. */
export class AcumuladoFijo implements ConsultasDeAcumulado {
  readonly preguntas: object[] = [];

  constructor(public centavos = 0) {}

  deUnBeneficiario(filtro: Parameters<ConsultasDeAcumulado['deUnBeneficiario']>[0]): Promise<number> {
    this.preguntas.push(filtro);
    return Promise.resolve(this.centavos);
  }

  deUnaCuentaDestino(filtro: Parameters<ConsultasDeAcumulado['deUnaCuentaDestino']>[0]): Promise<number> {
    this.preguntas.push(filtro);
    return Promise.resolve(this.centavos);
  }
}

/** La puerta de aprobación con reglas y acumulado fijos; por omisión nada pide aprobación. */
export function puertaDeAprobacionDePrueba(cambios: Partial<ReglasDeAprobacion> = {}) {
  const politica = new PoliticaDeAprobacionesFija({ ...REGLAS_SIN_APROBACIONES, ...cambios });
  const acumulado = new AcumuladoFijo();
  return { politica, acumulado, puerta: new PuertaDeAprobacion({ politica, acumulado }) };
}
