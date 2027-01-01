import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { AporteDeDinero, ConsultaDeDinero } from '../../core/contratos/presupuestos-dinero.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { VecinosDelDinero } from '../aplicacion/puertos/lecturas-del-dinero.js';
import type { Regimen } from '../dominio/dinero/impuestos.js';

/** Pregunta por el mediador a los módulos activos (`presupuestos.dinero`); Presupuestos no conoce a quienes responden. */
export class VecinosDelDineroEnMediador implements VecinosDelDinero {
  async aportes(operador: Operador, consulta: ConsultaDeDinero): Promise<AporteDeDinero[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'presupuestos.dinero', consulta);
    return respuestas.map(({ respuesta }) => respuesta);
  }

  regimenEn(operador: Operador, fecha: string): Promise<Regimen | null> {
    return mediador
      .enviar(operador, 'libro-de-compras.regimen_en_la_fecha', { fecha })
      .then((respuesta) => respuesta && { iva: respuesta.regimenIva, isr: respuesta.regimenIsr });
  }
}
