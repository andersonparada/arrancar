import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { totalesDe, type LineaDePartida } from './linea-de-partida.js';
import { Partida, type PartidaId } from './partida.js';
import { camposDeNuevaPartida } from './propiedades-de-partida.js';
import type { OrigenDePartida } from './hechos/plan-de-hecho.js';
import { periodoDeFecha } from './periodo.js';

/** Una línea sin numerar, tal como la arma el armador de partidas automáticas. */
export type LineaSinNumerar = Omit<LineaDePartida, 'numero'>;

export interface DatosDePartidaAutomatica {
  empresaId: string;
  /** El evento cuyo hecho originó la partida. */
  hechoEventoId: string;
  /** Fecha contable. */
  fecha: string;
  fechaDelHecho: string;
  glosa: string;
  origen: OrigenDePartida;
  lineas: readonly LineaSinNumerar[];
  /** La partida que esta reversa deshace. */
  reversaDeId?: PartidaId;
}

const llaveDeLinea = (linea: LineaSinNumerar) =>
  [
    linea.cuentaId,
    linea.terceroId,
    linea.cuentaBancariaId,
    linea.documentoId,
    linea.debe > 0 ? 'debe' : 'haber',
    linea.descripcion,
    linea.referenciaReservada,
  ].join('|');

/** Junta las líneas iguales (misma cuenta, tercero, auxiliares y lado), quita las de monto cero y las numera. */
export function consolidarLineas(lineas: readonly LineaSinNumerar[]): LineaDePartida[] {
  const juntas = new Map<string, LineaSinNumerar>();
  for (const linea of lineas.filter(({ debe, haber }) => debe > 0 || haber > 0)) {
    const llave = llaveDeLinea(linea);
    const previa = juntas.get(llave);
    juntas.set(
      llave,
      previa ? { ...previa, debe: previa.debe + linea.debe, haber: previa.haber + linea.haber } : linea,
    );
  }
  return [...juntas.values()].map((linea, indice) => ({ ...linea, numero: indice + 1 }));
}

/**
 * Una partida automática, ya con su fecha contable: nace en borrador (el caso de uso la guarda y la contabiliza) y lleva
 * el hecho y el documento de origen. La fecha y los totales salen de lo que se le dé.
 */
export function partidaAutomatica(datos: DatosDePartidaAutomatica): Partida {
  const lineas = consolidarLineas(datos.lineas);
  const periodo = periodoDeFecha(datos.fecha, false);
  return Partida.reconstruir({
    ...camposDeNuevaPartida(),
    id: Identificador.nuevo(),
    empresaId: Identificador.desde(datos.empresaId),
    tipo: 'automatica',
    fecha: datos.fecha,
    fechaDelHecho: datos.fechaDelHecho,
    ejercicio: periodo.ejercicio,
    mes: periodo.mes,
    glosa: datos.glosa,
    total: totalesDe(lineas).debe,
    esConciliatoria: false,
    hechoEventoId: datos.hechoEventoId,
    origenModulo: datos.origen.modulo,
    origenDocumentoId: datos.origen.documentoId,
    reversaDeId: datos.reversaDeId ?? null,
    lineas,
  });
}
