import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import {
  avisoDePeriodoDePago,
  avisoDeSalarioBajoElMinimo,
  bajoElMinimo,
  minimoEnCentavos,
  type AvisoDePuesto,
} from '../dominio/avisos-de-puesto.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import { CIRCUNSCRIPCIONES, type Circunscripcion } from '../dominio/salario-minimo.js';
import type { PuestoDto, VistaDelPuesto } from './dto/puesto.dto.js';
import type { LectorDeCifras } from './lector-de-cifras.js';

/**
 * Lo que conviene avisar de un puesto (no bloquea nada): el pago mensual del trabajo manual y el salario bajo el
 * mínimo de alguna circunscripción. El segundo habla del salario, así que solo lo ve quien tiene `montos.ver`.
 */
export class AvisosDelPuesto {
  constructor(
    private readonly cifras: Pick<LectorDeCifras, 'salarioMinimo'>,
    private readonly reloj: Reloj,
  ) {}

  async de(operador: Operador, puesto: PuestoDto, vista: VistaDelPuesto): Promise<AvisoDePuesto[]> {
    const avisos = [avisoDePeriodoDePago(puesto)];
    if (vista.verMontos)
      avisos.push(avisoDeSalarioBajoElMinimo(await this.circunscripcionesBajoElMinimo(operador, puesto)));
    return avisos.filter((aviso): aviso is AvisoDePuesto => aviso !== null);
  }

  private async circunscripcionesBajoElMinimo(operador: Operador, puesto: PuestoDto): Promise<Circunscripcion[]> {
    if (puesto.salarioBase === null) return [];
    const hoy = await this.reloj.hoy(operador);
    const bajas: Circunscripcion[] = [];
    for (const circunscripcion of CIRCUNSCRIPCIONES) {
      const minimo = await this.minimoVigente(puesto, circunscripcion, hoy);
      if (minimo && bajoElMinimo(puesto, minimo)) bajas.push(circunscripcion);
    }
    return bajas;
  }

  /** El mínimo de la ley; si nadie lo cargó para esa fecha no se avisa (no se adivina). */
  private async minimoVigente(puesto: PuestoDto, circunscripcion: Circunscripcion, hoy: string) {
    try {
      const { diario, mensual } = await this.cifras.salarioMinimo(puesto.actividad, circunscripcion, hoy);
      return minimoEnCentavos(diario, mensual);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
