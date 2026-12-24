import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CobroDirectoDelRango } from '../../puertos/puertos-del-efectivo-directo.js';

export interface DirectosQueJuntosPasanDto {
  clienteNombre: string;
  fecha: string;
  cantidad: number;
  total: string;
  recibos: string;
}

function agrupados(filas: readonly CobroDirectoDelRango[]): CobroDirectoDelRango[][] {
  const grupos = new Map<string, CobroDirectoDelRango[]>();
  for (const fila of filas) {
    const clave = `${fila.cobro.clienteId}|${fila.cobro.fecha}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), fila]);
  }
  return [...grupos.values()];
}

const totalDe = (grupo: readonly CobroDirectoDelRango[]) =>
  grupo.reduce((suma, { cobro }) => suma + cobro.montoCentavos, 0);

/** Algún recibo entró solo, sin pasar del tope, y entre todos sí pasan: se marcan, no se bloquean. */
const pasanJuntos = (grupo: readonly CobroDirectoDelRango[], topeCentavos: number) =>
  grupo.length > 1 && totalDe(grupo) > topeCentavos && grupo.some(({ cobro }) => cobro.montoCentavos <= topeCentavos);

/**
 * Varios cobros directos vigentes del mismo cliente y día que juntos pasan del tope de la empresa: así no se ve como
 * uno solo lo que se cobró en partes para no pedir otra persona.
 */
export function directosQueJuntosPasan(
  filas: readonly CobroDirectoDelRango[],
  topeCentavos: number,
): DirectosQueJuntosPasanDto[] {
  return agrupados(filas.filter(({ contabaAlHasta }) => contabaAlHasta))
    .filter((grupo) => pasanJuntos(grupo, topeCentavos))
    .map((grupo) => ({
      clienteNombre: grupo[0]!.clienteNombre,
      fecha: grupo[0]!.cobro.fecha,
      cantidad: grupo.length,
      total: deCentavos(totalDe(grupo)),
      recibos: grupo.map(({ cobro }) => cobro.numeroImpreso ?? String(cobro.numero)).join(', '),
    }));
}
