/** Cada mes como se ve en su tarjeta: lo que entra y sale, lo previsto que se puede marcar y los impuestos. Sin Vue. */
import type {
  DineroPorMes,
  LineaDeDinero,
  MesDeDinero,
  PendienteDeDinero,
  PrevistoPorPagar,
  SentidoDelDinero,
} from '../../servicios/dinero.api';
import { aCentavos } from '../presupuestos/montos';
import { sumar } from './respuesta';

/** El nombre que el servidor da a lo que sale del presupuesto. */
const LO_PREVISTO = 'Lo previsto';

export interface Previsto extends PrevistoPorPagar {
  clave: string;
  /** Se esperaba en un mes que ya pasó. */
  atrasado: boolean;
}

export interface Lado {
  sentido: SentidoDelDinero;
  titulo: string;
  total: string;
  previsto: Previsto[];
  lineas: LineaDeDinero[];
}

export interface TarjetaDeMes extends MesDeDinero {
  falta: boolean;
  lados: Lado[];
}

export const claveDe = ({ renglonId, mes }: PendienteDeDinero) => `${renglonId}|${mes}`;

const porNombre = (a: PendienteDeDinero, b: PendienteDeDinero) =>
  a.rubro.localeCompare(b.rubro, 'es') || a.mes.localeCompare(b.mes);

function previstoDe(dinero: DineroPorMes, mes: string): Previsto[] {
  const mesActual = `${dinero.hoy.slice(0, 7)}-01`;
  return dinero.previsto
    .filter((p) => p.mesDePago === mes)
    .map((p) => ({ ...p, clave: claveDe(p), atrasado: p.mes < mesActual }))
    .sort(porNombre);
}

function ladoDe(dinero: DineroPorMes, mes: MesDeDinero, sentido: SentidoDelDinero): Lado {
  return {
    sentido,
    titulo: sentido === 'entra' ? 'Entra' : 'Sale',
    total: sentido === 'entra' ? mes.entra : mes.sale,
    previsto: previstoDe(dinero, mes.mes).filter((p) => p.sentido === sentido),
    lineas: mes.lineas
      .filter((l) => l.sentido === sentido && l.origen !== LO_PREVISTO)
      .sort((a, b) => a.origen.localeCompare(b.origen, 'es')),
  };
}

export const tarjetasDeMes = (dinero: DineroPorMes): TarjetaDeMes[] =>
  dinero.meses.map((mes) => ({
    ...mes,
    falta: aCentavos(mes.termina) < 0,
    lados: [ladoDe(dinero, mes, 'entra'), ladoDe(dinero, mes, 'sale')],
  }));

/** Una fila por renglón y mes: lo original y lo movido a ese mes se responden juntos. */
export function atrasadosDe(pendientes: readonly PendienteDeDinero[]): (PendienteDeDinero & { clave: string })[] {
  const grupos = new Map<string, PendienteDeDinero & { clave: string }>();
  for (const pendiente of pendientes) {
    const clave = claveDe(pendiente);
    const antes = grupos.get(clave);
    const monto = sumar([pendiente.monto, antes?.monto ?? '0']);
    grupos.set(clave, { ...pendiente, clave, monto, sinIva: sumar([pendiente.sinIva, antes?.sinIva ?? '0']) });
  }
  return [...grupos.values()].sort(porNombre);
}
