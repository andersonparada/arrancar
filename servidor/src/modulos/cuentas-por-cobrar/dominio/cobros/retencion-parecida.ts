import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import type { ReglaDeRetencionRecibida } from '../../../core/contratos/libro-de-ventas.contratos.js';

/** De dónde viene una retención sin descontar: el saldo inicial de su última aplicación. */
export interface AntecedenteDeRetencion {
  retencionId: string;
  tipoDelDocumento: string;
  fechaDelDocumento: string;
  /** Ese saldo inicial hoy está anulado (se corrigió o se eliminó). */
  anulado: boolean;
}

/** Una retención de saldo inicial del cliente, informada y sin descontar. */
export interface RetencionPendiente {
  regla: ReglaDeRetencionRecibida;
  referencia: string;
  montoCentavos: number;
  /** `null` si nunca se aplicó: no tiene tipo ni fecha. */
  antecedente: AntecedenteDeRetencion | null;
}

/** La que se quiere informar sobre un saldo inicial. */
export interface RetencionNuevaDeSaldo {
  regla: ReglaDeRetencionRecibida;
  referencia: string;
  montoCentavos: number;
  tipoDelDocumento: string;
  fechaDelDocumento: string;
}

export class RetencionPendienteRepetida extends DatoInvalido {
  readonly codigo = 'retencion_repetida';

  constructor(campo: string) {
    super(
      'Ya está anotada y sin descontar: elíjala en la lista. Si está mal escrita, anúlela primero en Libro de ventas.',
      { campo },
    );
  }
}

const igualReferencia = (una: string, otra: string): boolean => una.trim().toUpperCase() === otra.trim().toUpperCase();

/** Solo se prueba que es la misma si estuvo en un saldo inicial hoy anulado con igual referencia y tipo. */
const esLaMisma = (nueva: RetencionNuevaDeSaldo, { referencia, antecedente }: RetencionPendiente): boolean =>
  antecedente !== null &&
  antecedente.anulado &&
  antecedente.tipoDelDocumento === nueva.tipoDelDocumento &&
  igualReferencia(referencia, nueva.referencia);

const seParece = (nueva: RetencionNuevaDeSaldo, pendiente: RetencionPendiente): boolean =>
  igualReferencia(pendiente.referencia, nueva.referencia) ||
  pendiente.montoCentavos === nueva.montoCentavos ||
  (pendiente.antecedente?.tipoDelDocumento === nueva.tipoDelDocumento &&
    pendiente.antecedente.fechaDelDocumento === nueva.fechaDelDocumento);

/**
 * Compara la retención que se quiere informar con las que el cliente tiene sin descontar, de la misma regla.
 * @returns el aviso de cada parecida. @throws RetencionPendienteRepetida
 */
export function compararConPendientes(
  nueva: RetencionNuevaDeSaldo,
  pendientes: readonly RetencionPendiente[],
  campo: string,
): string[] {
  const deSuRegla = pendientes.filter(({ regla }) => regla === nueva.regla);
  if (deSuRegla.some((pendiente) => esLaMisma(nueva, pendiente))) throw new RetencionPendienteRepetida(campo);
  return deSuRegla
    .filter((pendiente) => seParece(nueva, pendiente))
    .map(
      ({ referencia, montoCentavos }) =>
        `Este cliente ya tiene una retención parecida sin descontar (${referencia}, Q${deCentavos(montoCentavos)}). Si es la misma, elíjala en la lista.`,
    );
}
