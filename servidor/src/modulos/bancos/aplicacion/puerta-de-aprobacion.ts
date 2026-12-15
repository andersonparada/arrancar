import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../dominio/centavos.js';
import {
  EvaluadorDeAprobacion,
  sinAprobacion,
  type DecisionDeAprobacion,
  type TipoDeAprobacion,
} from '../dominio/aprobaciones/evaluador-de-aprobacion.js';
import type { ConversionDeMoneda } from './conversion-de-moneda.js';
import { RequiereAprobacion } from './errores-de-aprobaciones.js';
import type { ConsultasDeAcumulado } from './puertos/consultas-de-acumulado.js';
import type { PoliticaDeAprobaciones } from './puertos/politica-de-aprobaciones.js';

/** El pago que se va a registrar o a solicitar. */
export interface PagoARevisar {
  tipo: TipoDeAprobacion;
  /** Solo cuenta en una nota de débito: si su concepto pide aprobación. */
  pideElConcepto: boolean;
  fecha: string;
  /** En la moneda de la cuenta. */
  monto: string;
  /** La cuenta de la que sale: con ella el monto se lleva a quetzales al tipo de la fecha (el umbral es en quetzales). */
  cuentaBancariaId?: string;
  /** Si el que llama ya conoce el equivalente (una orden de otro módulo), se usa tal cual. */
  montoEnQuetzales?: string;
  /** Del cheque y de la nota; en la transferencia, nulo. Una nota puede venir sin él. */
  beneficiario: string | null;
  /** Solo la transferencia: su «beneficiario» es la cuenta destino. */
  cuentaDestinoId: string | null;
  /** El movimiento que se corrige: no se suma a sí mismo. */
  excluirMovimientoId?: string;
}

interface Dependencias {
  politica: PoliticaDeAprobaciones;
  acumulado: ConsultasDeAcumulado;
  /** Sin ella el monto se toma como quetzales. */
  conversion?: Pick<ConversionDeMoneda, 'delMovimiento'>;
}

/**
 * Lo que los casos de uso de Bancos preguntan antes de registrar un egreso: si pide aprobación y de cuántas personas.
 * Corre dentro de la unidad de trabajo de quien lo llama (la suma ve lo ya registrado en esa transacción).
 */
export class PuertaDeAprobacion {
  constructor(private readonly dependencias: Dependencias) {}

  /** Cuántos aprobadores pide el pago; `aprobadores` 0 si no pasa por aprobación. */
  async evaluar(operador: Operador, pago: PagoARevisar): Promise<DecisionDeAprobacion> {
    const evaluador = new EvaluadorDeAprobacion(await this.dependencias.politica.reglas(operador));
    if (!evaluador.podriaPedirla(pago)) return sinAprobacion(aCentavos(pago.monto));
    const montoCentavos = aCentavos(await this.equivalenteEnQuetzales(pago));
    const previoCentavos = await this.previo(evaluador, pago);
    return evaluador.decidir({ montoCentavos, previoCentavos });
  }

  /** @throws RequiereAprobacion si el pago pide aprobación: no se registra directo, se envía como solicitud. */
  async exigirQueNoPida(operador: Operador, pago: PagoARevisar): Promise<void> {
    const { aprobadores, nivel, acumuladoCentavos } = await this.evaluar(operador, pago);
    if (aprobadores === 0 || nivel === null) return;
    throw new RequiereAprobacion({ aprobadores, nivel, acumulado: deCentavos(acumuladoCentavos) });
  }

  /** El umbral es uno solo, en quetzales: lo que está en otra moneda se compara por su equivalente al tipo de su fecha. */
  private async equivalenteEnQuetzales(pago: PagoARevisar): Promise<string> {
    if (pago.montoEnQuetzales !== undefined) return pago.montoEnQuetzales;
    const { conversion } = this.dependencias;
    if (!conversion || !pago.cuentaBancariaId) return pago.monto;
    const { cuentaBancariaId, fecha, monto } = pago;
    const resuelta = await conversion.delMovimiento({ cuentaBancariaId, fecha, monto, confirmarTipoAnterior: true });
    return resuelta.montoEnQuetzales;
  }

  private async previo(evaluador: EvaluadorDeAprobacion, pago: PagoARevisar): Promise<number> {
    const periodo = evaluador.periodo(pago.fecha);
    if (!periodo) return 0;
    const { acumulado } = this.dependencias;
    if (pago.tipo === 'transferencia') {
      return pago.cuentaDestinoId
        ? acumulado.deUnaCuentaDestino({ cuentaDestinoId: pago.cuentaDestinoId, periodo })
        : 0;
    }
    const beneficiario = pago.beneficiario?.trim();
    if (!beneficiario) return 0;
    return acumulado.deUnBeneficiario({ beneficiario, periodo, excluirMovimientoId: pago.excluirMovimientoId });
  }
}
