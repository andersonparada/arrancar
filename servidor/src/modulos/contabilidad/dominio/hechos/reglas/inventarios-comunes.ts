import { TIPOS_DE_INVENTARIO } from '../../../../core/contratos/inventarios-contabilidad.contratos.js';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  fechaDeOcurrencia,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';

/** Los recursos de Inventarios que son origen de partidas (`<modulo>.<plural>`). */
export const ORIGENES_DE_INVENTARIOS = {
  documentos: 'inventarios.documentos',
  saldosIniciales: 'inventarios.saldos-iniciales',
  deterioros: 'inventarios.deterioros',
  ligas: 'inventarios.facturas-de-entradas',
  bajas: 'inventarios.bajas-por-facturar',
} as const;

/**
 * Plantilla de las reglas de Inventarios (patrón Template Method): los eventos anteriores a la versión que Contabilidad
 * sabe contabilizar quedan sin partida (no traen lo que hace falta y no se asientan hacia atrás).
 */
export abstract class ReglaDeInventarios<Datos> implements ReglaDeHecho {
  abstract readonly nombres: readonly string[];
  protected readonly version: number = 2;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    if (evento.version < this.version) return { tipo: 'sin_partida', fechaDelHecho: fechaDeOcurrencia(evento) };
    if (evento.version > this.version) throw new VersionNoSoportada(evento.nombre, evento.version);
    return this.planearDatos(datosDelEvento<Datos>(evento), { evento, contexto });
  }

  protected abstract planearDatos(
    datos: Datos,
    hecho: { evento: EventoParaRegla; contexto: ContextoDeReglas },
  ): PlanDeHecho;
}

/**
 * Un tipo vacío o desconocido nunca usa la cuenta general: el hecho queda con error.
 * @throws HechoIncompleto
 */
export function tipoDe(tipo: string | undefined, evento: EventoParaRegla): string {
  if (!tipo || !(TIPOS_DE_INVENTARIO as readonly string[]).includes(tipo)) {
    throw new HechoIncompleto(evento.nombre, 'tipoDeInventario');
  }
  return tipo;
}

/** La línea del inventario del tipo del renglón. */
export function inventario(tipo: string, monto: { debe: number } | { haber: number }): LineaPlanificada {
  return { rol: 'inventario', llave: tipo, debe: 0, haber: 0, ...monto };
}

/** La línea del costo de ventas del tipo del renglón. */
export function costoDeVentas(tipo: string, monto: { debe: number } | { haber: number }): LineaPlanificada {
  return { rol: 'costo_de_ventas', llave: tipo, debe: 0, haber: 0, ...monto };
}

/** El gasto del concepto. @throws HechoIncompleto sin concepto. */
export function gastoDelConcepto(conceptoId: string | null | undefined, evento: EventoParaRegla) {
  if (!conceptoId) throw new HechoIncompleto(evento.nombre, 'conceptoDeGastoId');
  return { rol: 'gasto_por_concepto' as const, llave: conceptoId };
}

export const hayMonto = (lineas: readonly LineaPlanificada[]) => lineas.some(({ debe, haber }) => debe || haber);

/** La partida, o `sin_partida` si ninguna línea tiene monto. */
export function planDePartida(partida: PartidaPlanificada): PlanDeHecho {
  if (!hayMonto(partida.lineas)) return { tipo: 'sin_partida', fechaDelHecho: partida.fechaDelHecho };
  return { tipo: 'partida', partida };
}

type Cuenta = Omit<LineaPlanificada, 'debe' | 'haber'>;

/** La línea por un monto con signo: positivo carga, negativo abona. */
export function cargo(cuenta: Cuenta, monto: number): LineaPlanificada {
  return { ...cuenta, debe: Math.max(monto, 0), haber: Math.max(-monto, 0) };
}

/** La cuenta de lo que se corrige de esos documentos. La de inventario sigue el enlace de hoy: con ella se cuadra. */
export function corrigiendo(cuenta: Cuenta, documentoIds: readonly string[]): Cuenta {
  if (cuenta.rol === 'inventario') return cuenta;
  const modulo = ORIGENES_DE_INVENTARIOS.documentos;
  const corrigeA = [...new Set(documentoIds)].map((documentoId) => ({ modulo, documentoId }));
  return { ...cuenta, corrigeA };
}
