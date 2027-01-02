import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EVENTOS_DE_ANULACION } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { EVENTOS_DE_CLASIFICACION } from '../../../dominio/hechos/movimientos-de-la-linea.js';
import { EVENTOS_DE_SALDO_INICIAL_DE_BODEGA } from '../../../dominio/hechos/reglas/inventarios-saldos-iniciales.js';
import { seArmoSinInventarios } from '../../../dominio/hechos/saldos-de-bodega-en-la-apertura.js';
import { cargarContextoDeReglas } from './contexto-de-reglas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { ProcesadorDeEvento } from './procesador-de-evento.js';

const NOMBRES = [...EVENTOS_DE_CLASIFICACION, ...EVENTOS_DE_ANULACION, ...EVENTOS_DE_SALDO_INICIAL_DE_BODEGA];

/** Cuántos eventos se leen por página. */
const PAGINA = 200;

/**
 * Vuelve a contabilizar, en orden de llegada, las salidas de la puente y las anulaciones que un rearme de la apertura
 * dejó pendientes, en la misma transacción y ya con la hora nueva de armado: lo que la apertura trae sale sin partida y
 * lo que conserva la suya no se repite.
 * También resuelve los saldos iniciales de bodega anotados antes de que la contabilidad existiera, que si no se contarían
 * en «Hechos sin partida» (QA-21, punto 12): la apertura ya los trae.
 */
export class ReprocesarClasificaciones {
  private readonly procesador: ProcesadorDeEvento;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.procesador = new ProcesadorDeEvento(dependencias);
  }

  async ejecutar(operador: Operador): Promise<void> {
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    const cargado = await cargarContextoDeReglas(this.dependencias, operador, carga);
    if (!cargado) return;
    const { contexto } = cargado;
    const conSaldos = await this.laAperturaTraeLaBodega();
    let despuesDe = 0;
    for (;;) {
      const pagina = { limite: PAGINA, despuesDe };
      const eventos = await this.dependencias.pendientes.pendientes(NOMBRES, pagina);
      if (eventos.length === 0) return;
      for (const evento of eventos) {
        const hecho = await this.dependencias.hechos.buscarBloqueando(evento.id);
        if (!leToca(evento.nombre, hecho?.estado, conSaldos)) continue;
        await this.procesador.procesar(operador, evento, { reproceso: true, contexto });
      }
      despuesDe = eventos.at(-1)!.numero ?? Number.MAX_SAFE_INTEGER;
    }
  }

  /** Armada sin Inventarios, los saldos de bodega no están en la apertura: no se dan por resueltos. */
  private async laAperturaTraeLaBodega(): Promise<boolean> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    return !inicio || !seArmoSinInventarios(inicio);
  }
}

/** Solo lo pendiente; y lo que nunca llegó a hecho, si es un saldo inicial de bodega que la apertura trae. */
function leToca(nombre: string, estado: string | undefined, conSaldos: boolean): boolean {
  const esSaldo = EVENTOS_DE_SALDO_INICIAL_DE_BODEGA.includes(nombre);
  if (esSaldo && !conSaldos) return false;
  return estado === undefined ? esSaldo : estado === 'pendiente';
}
