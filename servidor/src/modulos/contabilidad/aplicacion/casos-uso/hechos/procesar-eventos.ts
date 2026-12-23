import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import { inicioDesfasadoDeLaCarga } from '../apertura/inicio-segun-la-carga.js';
import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import { cargarContextoDeReglas } from './contexto-de-reglas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { ProcesadorDeEvento } from './procesador-de-evento.js';

/**
 * Contabiliza los eventos que otro módulo acaba de registrar, dentro de su misma transacción (`core.eventos_registrados`).
 * Sin la contabilidad iniciada no hace nada: los eventos quedan en el registro para cuando se inicie y se reprocese.
 * Tampoco mientras su fecha de inicio y la de la empresa no concuerden.
 * Un error esperado deja el hecho `con_error` sin romper la operación; el veto de un período cerrado sí la deshace.
 */
export class ProcesarEventos {
  private readonly procesador: ProcesadorDeEvento;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.procesador = new ProcesadorDeEvento(dependencias);
  }

  /** @throws PeriodoContableCerrado o PeriodoDefinitivo si el evento cancela algo de un período que ya no se puede tocar. */
  ejecutar(operador: Operador, eventos: readonly EventoRegistrado[]): Promise<void> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      if (!eventos.some(({ nombre }) => this.dependencias.catalogo.de(nombre))) return;
      const contexto = await this.contexto(operador);
      if (!contexto) return;
      for (const evento of eventos) {
        await this.procesador.procesar(operador, evento, { reproceso: false, contexto });
      }
    });
  }

  /** `null` sin contabilidad iniciada o con las fechas desfasadas: los eventos quedan para el reproceso. */
  private async contexto(operador: Operador): Promise<ContextoDeReglas | null> {
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    await this.dependencias.hechos.bloquearContabilizacion();
    const cargado = await cargarContextoDeReglas(this.dependencias, operador, carga);
    if (!cargado) return null;
    const { inicio, contexto } = cargado;
    const { fechaDeInicio } = carga;
    return fechaDeInicio && inicioDesfasadoDeLaCarga(inicio, fechaDeInicio) ? null : contexto;
  }
}
