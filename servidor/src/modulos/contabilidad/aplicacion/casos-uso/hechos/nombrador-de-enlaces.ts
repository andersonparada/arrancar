import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LlaveDeEnlace, RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { FaltaEnlace } from '../../../dominio/hechos/errores-de-hechos.js';
import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import type { LlavesDeEnlaceDeLosModulos } from '../../puertos/enlaces.js';

/**
 * Le pone al `falta_enlace` el nombre del registro que falta enlazar (el concepto, la cuenta bancaria…), que solo lo
 * sabe el módulo dueño. Cada rol se pregunta una vez por corrida: el contexto de reglas es de una sola.
 */
export class NombradorDeEnlaces {
  private readonly preguntadas = new WeakMap<ContextoDeReglas, Map<RolDeCuenta, LlaveDeEnlace[]>>();

  constructor(private readonly llaves: LlavesDeEnlaceDeLosModulos) {}

  /** Cualquier otro error, o un enlace sin llave, vuelve como vino. */
  async conNombres(error: unknown, operador: Operador, contexto: ContextoDeReglas): Promise<unknown> {
    if (!(error instanceof FaltaEnlace) || !error.llave) return error;
    const ofrecidas = await this.de(error.rol, operador, contexto);
    const nombre = ofrecidas.find(({ llave }) => llave === error.llave)?.nombre;
    return nombre ? new FaltaEnlace(error.rol, error.llave, nombre) : error;
  }

  private async de(rol: RolDeCuenta, operador: Operador, contexto: ContextoDeReglas): Promise<LlaveDeEnlace[]> {
    const deLaCorrida = this.preguntadas.get(contexto) ?? new Map<RolDeCuenta, LlaveDeEnlace[]>();
    this.preguntadas.set(contexto, deLaCorrida);
    const ofrecidas = deLaCorrida.get(rol) ?? (await this.llaves.de(operador, rol));
    deLaCorrida.set(rol, ofrecidas);
    return ofrecidas;
  }
}
