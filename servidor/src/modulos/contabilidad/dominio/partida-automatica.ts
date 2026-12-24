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
  deLoRecogido?: boolean;
}

/**
 * Lo que distingue a una línea de otra, sin mirar el lado: dos líneas solo se juntan o se compensan si coincide todo. El
 * centro de costo cuenta: el gasto de una localidad o un departamento no se pasa a otro (CT-LOC).
 */
export const auxiliaresDeLinea = (linea: LineaSinNumerar) => [
  linea.cuentaId,
  linea.terceroId,
  linea.localidadId,
  linea.departamentoId,
  linea.cuentaBancariaId,
  linea.documentoId,
  linea.descripcion,
  linea.referenciaReservada,
];

/** Dos funciones que comparten cuenta no se juntan (CT-ORI-m): se perdería una. */
const llaveDeLinea = (linea: LineaSinNumerar) =>
  [...auxiliaresDeLinea(linea), linea.rol, linea.llave, linea.debe > 0 ? 'debe' : 'haber'].join('|');

/** Junta las líneas iguales (mismo rol y llave, cuenta, tercero, centro de costo, auxiliares y lado), quita las de monto cero y las numera. */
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
    deLoRecogido: datos.deLoRecogido ?? false,
    lineas,
  });
}
