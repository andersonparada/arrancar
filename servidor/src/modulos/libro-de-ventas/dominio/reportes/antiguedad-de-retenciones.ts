import type { RetencionSinConstancia } from './filas-de-reportes.js';

/** Los tramos de antigüedad, en días desde que el cliente descontó la retención. */
export const TRAMOS_DE_ANTIGUEDAD = ['0 a 30 días', '31 a 60 días', '61 a 90 días', 'Más de 90 días'] as const;

const DIA = 86_400_000;

/** Los días entre dos fechas `AAAA-MM-DD` (0 si la descontada es posterior al corte). */
export function diasDeAntiguedad(descontadaEn: string, corte: string): number {
  return Math.max(0, Math.round((Date.parse(corte) - Date.parse(descontadaEn)) / DIA));
}

/** El tramo (0 a 3) de una antigüedad en días. */
export function tramoDe(dias: number): number {
  if (dias <= 30) return 0;
  if (dias <= 60) return 1;
  return dias <= 90 ? 2 : 3;
}

export interface ClienteSinConstancia {
  clienteId: string;
  cliente: string;
  nitDelCliente: string | null;
  cantidad: number;
  total: number;
  /** El monto de cada tramo, en el orden de `TRAMOS_DE_ANTIGUEDAD`. */
  porTramo: [number, number, number, number];
  /** La fecha de la descontada más vieja del cliente. */
  masAntiguaDesde: string;
  diasDeLaMasAntigua: number;
}

function sumar(grupo: ClienteSinConstancia | undefined, fila: RetencionSinConstancia, corte: string) {
  const dias = diasDeAntiguedad(fila.descontadaEn, corte);
  const base: ClienteSinConstancia = grupo ?? {
    clienteId: fila.clienteId,
    cliente: fila.cliente,
    nitDelCliente: fila.nitDelCliente,
    cantidad: 0,
    total: 0,
    porTramo: [0, 0, 0, 0],
    masAntiguaDesde: fila.descontadaEn,
    diasDeLaMasAntigua: dias,
  };
  const porTramo = [...base.porTramo] as ClienteSinConstancia['porTramo'];
  const tramo = tramoDe(dias);
  porTramo[tramo] = (porTramo[tramo] ?? 0) + fila.monto;
  return {
    ...base,
    cantidad: base.cantidad + 1,
    total: base.total + fila.monto,
    porTramo,
    masAntiguaDesde: fila.descontadaEn < base.masAntiguaDesde ? fila.descontadaEn : base.masAntiguaDesde,
    diasDeLaMasAntigua: Math.max(base.diasDeLaMasAntigua, dias),
  };
}

/** Reparte las retenciones descontadas sin constancia por cliente y tramo de antigüedad; los más viejos primero. */
export function agruparPorAntiguedad(filas: readonly RetencionSinConstancia[], corte: string): ClienteSinConstancia[] {
  const clientes = new Map<string, ClienteSinConstancia>();
  for (const fila of filas) clientes.set(fila.clienteId, sumar(clientes.get(fila.clienteId), fila, corte));
  return [...clientes.values()].sort(
    (a, b) => b.diasDeLaMasAntigua - a.diasDeLaMasAntigua || a.cliente.localeCompare(b.cliente, 'es'),
  );
}
