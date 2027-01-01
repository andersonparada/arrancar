import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { CAUSA_DE_MERMA } from '../../../dominio/ajuste.js';
import { avisoAlAnularCorreccionAntigua } from '../../../dominio/avisos-de-soporte.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import type { FaltanteDeUnMovimiento, LineaConFactura } from '../../puertos/soporte-y-factura.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';
import { esDeUnAnioAnterior, eventosDeSoporte } from './eventos-de-soporte.js';

export interface CorreccionAnulada {
  ajusteId: string;
  /** La fecha del ajuste de error de registro que se anula. */
  fecha: string;
  lineas: readonly LineaConFactura[];
  /** Sus movimientos, leídos antes de anular. */
  movimientos: readonly MovimientoDelKardex[];
  verCostos: boolean;
}

export interface SoporteAlAnular {
  eventos: EventoDominio[];
  avisos: string[];
}

/** El error abonó la cuenta que el faltante tenía al aprobarse: si su soporte cambió, ese monto se mueve. */
const cambioDeCuenta = (error: LineaConFactura, faltante: LineaConFactura): boolean =>
  faltante.causa !== CAUSA_DE_MERMA &&
  error.origenConSoporte !== null &&
  faltante.conSoporte !== null &&
  error.origenConSoporte !== faltante.conSoporte;

/**
 * Al anular un error de registro (§INV-SF G.5), después de anular su documento (que ya tomó el candado del artículo):
 * si el soporte del faltante cambió desde que se aprobó el error, pasa el monto anulado a la cuenta que hoy le toca.
 * No bloquea el ajuste del faltante, para no invertir el orden de los candados.
 */
export async function soporteAlAnularCorreccion(
  dependencias: DependenciasDeAjustes,
  operador: Operador,
  anulada: CorreccionAnulada,
): Promise<SoporteAlAnular> {
  const errores = anulada.lineas.filter((linea) => linea.causa === 'error_de_registro');
  const origenes = anulada.movimientos.flatMap((m) => m.movimientoDeOrigenId ?? []);
  const faltantes = await dependencias.soporteYFactura.faltantesDeMovimientos(origenes);
  const resultado: SoporteAlAnular = { eventos: [], avisos: [] };
  for (const error of errores) {
    const movimiento = anulada.movimientos.find(({ id }) => id === error.movimientoId);
    const faltante = faltantes.find(({ linea }) => linea.movimientoId === movimiento?.movimientoDeOrigenId);
    if (!movimiento || !faltante || !cambioDeCuenta(error, faltante.linea)) continue;
    await sumarCambio(dependencias, operador, { anulada, faltante, movimiento, resultado });
  }
  return { eventos: resultado.eventos, avisos: [...new Set(resultado.avisos)] };
}

async function sumarCambio(
  dependencias: DependenciasDeAjustes,
  operador: Operador,
  datos: {
    anulada: CorreccionAnulada;
    faltante: FaltanteDeUnMovimiento;
    movimiento: MovimientoDelKardex;
    resultado: SoporteAlAnular;
  },
): Promise<void> {
  const { anulada, faltante, movimiento, resultado } = datos;
  const origen = (await dependencias.ajustes.buscar(faltante.ajusteId))!;
  const costo = movimiento.costoTotal < 0n ? -movimiento.costoTotal : movimiento.costoTotal;
  // El error de un año posterior abonó la recuperación de costos: moverlo crearía otro descuadre.
  if (origen.fecha.slice(0, 4) !== anulada.fecha.slice(0, 4) || costo === 0n) return;
  const hoy = await dependencias.reloj.hoy(operador);
  const { ajusteId, linea } = faltante;
  const conSoporte = linea.conSoporte === true;
  const cambio = { ajusteId, lineas: [{ linea, costo }], hoy, conSoporte, ajusteDeCorreccionId: anulada.ajusteId };
  resultado.eventos.push(...(await eventosDeSoporte(dependencias, operador, cambio)));
  if (esDeUnAnioAnterior(origen.fecha, hoy)) {
    resultado.avisos.push(avisoAlAnularCorreccionAntigua(anulada.verCostos ? costo : null));
  }
}
