import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/cierre-de-ejercicio.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AvisosDeLosModulos } from '../aplicacion/puertos/puertos-de-cierre.js';

/** La pregunta va por el mediador (`preguntarATodos`): Contabilidad no conoce a quienes responden. */
export class AvisosDeLosModulosEnMediador implements AvisosDeLosModulos {
  async delMes(operador: Operador, rango: { desde: string; hasta: string; fechaDeInicio: string }) {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.revisar_cierre', rango);
    return respuestas.flatMap(({ respuesta }) => respuesta ?? []);
  }

  async delEjercicio(operador: Operador, ejercicio: number, fechaDeInicio: string) {
    const rango = { desde: `${ejercicio}-01-01`, hasta: `${ejercicio}-12-31`, fechaDeInicio };
    const pregunta = 'contabilidad.revisar_cierre_del_ejercicio';
    const respuestas = await mediador.preguntarATodos(operador, pregunta, rango);
    return respuestas.flatMap(({ respuesta }) => respuesta ?? []);
  }
}
