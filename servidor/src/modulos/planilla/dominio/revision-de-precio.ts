import { PrecioConTrabajoAnotado, PrecioRepetido } from './errores-de-labor.js';
import * as lineas from './lineas-de-precio.js';
import * as mensajes from './mensajes-de-rebaja.js';
import { sumarDias } from './periodos-de-planilla.js';
import { enDiezmilesimas, type PrecioVigente } from './reglas-de-precio.js';
import type { RelatoDePrecios } from './relato-de-precios.js';

const MOTIVO_MINIMO = 10;

export interface LoQueHayDelPrecio extends lineas.PreciosQueSeMiden {
  /** El último día pagado con precio en ese destino antes de `vigenciaSiguiente`. */
  ultimoDiaConPrecio: string | null;
  relato: RelatoDePrecios;
}

export interface RevisionDelPrecio {
  esRebaja: boolean;
  /** El precio con el que se comparó. */
  referencia: PrecioVigente | null;
  generalesQueNoLeAplican: PrecioVigente[];
  fincasQueNoCambian: PrecioVigente[];
}

const delMismoDestino = (nuevo: PrecioVigente, { propios }: LoQueHayDelPrecio) =>
  propios.filter((p) => p.localidadId === nuevo.localidadId);

/** Desde cuándo rige el siguiente precio del mismo destino: hasta ahí llega el nuevo. Nulo si no lo hay. */
export function vigenciaSiguiente(nuevo: PrecioVigente, propios: readonly PrecioVigente[]): string | null {
  const despues = propios
    .filter((p) => p.localidadId === nuevo.localidadId && p.vigenteDesde > nuevo.vigenteDesde)
    .map((p) => p.vigenteDesde);
  return despues.sort()[0] ?? null;
}

/** Hacia atrás solo entra si no cambia nada ya pagado: ningún día con precio entre su fecha y la vigencia siguiente. */
function exigirFechaLibre(nuevo: PrecioVigente, hay: LoQueHayDelPrecio): void {
  const { ultimoDiaConPrecio } = hay;
  if (delMismoDestino(nuevo, hay).some((p) => p.vigenteDesde === nuevo.vigenteDesde)) {
    throw new PrecioRepetido();
  }
  if (ultimoDiaConPrecio !== null && nuevo.vigenteDesde <= ultimoDiaConPrecio) {
    const libre = sumarDias(ultimoDiaConPrecio, 1);
    throw new PrecioConTrabajoAnotado(libre, vigenciaSiguiente(nuevo, hay.propios));
  }
}

/** Ni el siguiente del mismo destino ni, si es general, el primero de cada finca quedan como rebajas sin motivo. */
function exigirSinRebajaEscondida(nuevo: PrecioVigente, hay: LoQueHayDelPrecio): void {
  const [siguiente] = delMismoDestino(nuevo, hay)
    .filter((p) => p.vigenteDesde > nuevo.vigenteDesde)
    .sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde));
  if (siguiente && siguiente.motivo === null && enDiezmilesimas(siguiente.precio) < enDiezmilesimas(nuevo.precio)) {
    throw mensajes.siguienteMenor(hay.relato, siguiente);
  }
  if (nuevo.localidadId !== null) return;
  const fincas = lineas.fincasQueBajarian(hay.propios, nuevo);
  if (fincas.length > 0) throw mensajes.generalQueDejaRebajas(hay.relato, fincas);
}

function exigirRebajaValida(nuevo: PrecioVigente, referencia: PrecioVigente, hay: LoQueHayDelPrecio): void {
  const rebaja = { precio: nuevo, referencia };
  if (nuevo.vigenteDesde < hay.hoy) throw mensajes.rebajaHaciaAtras(hay.relato, rebaja);
  if ((nuevo.motivo?.trim().length ?? 0) < MOTIVO_MINIMO) throw mensajes.faltaElMotivo(hay.relato, rebaja);
}

/** ¿Es una rebaja? Si lo es, solo desde hoy y con su motivo (L5). Dice además a quién no le llega el precio. */
export function revisarPrecioNuevo(nuevo: PrecioVigente, hay: LoQueHayDelPrecio): RevisionDelPrecio {
  const valor = enDiezmilesimas(nuevo.precio);
  exigirFechaLibre(nuevo, hay);
  exigirSinRebajaEscondida(nuevo, hay);
  const referencia = lineas.precioDeReferencia(hay, { ...nuevo, fecha: nuevo.vigenteDesde });
  const esRebaja = referencia !== null && valor < enDiezmilesimas(referencia.precio);
  if (esRebaja) exigirRebajaValida(nuevo, referencia, hay);
  const esGeneral = nuevo.localidadId === null;
  return {
    esRebaja,
    referencia,
    generalesQueNoLeAplican: lineas.generalesQueNoLeAplican(hay, nuevo),
    fincasQueNoCambian: esGeneral ? lineas.fincasQueNoCambian(hay.propios, nuevo) : [],
  };
}
