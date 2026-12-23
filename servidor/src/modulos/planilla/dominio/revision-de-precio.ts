import { PrecioConTrabajoAnotado, PrecioRepetido } from './errores-de-labor.js';
import * as lineas from './lineas-de-precio.js';
import * as mensajes from './mensajes-de-rebaja.js';
import { sumarDias } from './periodos-de-planilla.js';
import { enDiezmilesimas, type PrecioVigente } from './reglas-de-precio.js';
import type { RelatoDePrecios } from './relato-de-precios.js';

const MOTIVO_MINIMO = 10;

export interface LoQueHayDelPrecio extends lineas.PreciosQueSeMiden {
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

function exigirFechaLibre(nuevo: PrecioVigente, hay: LoQueHayDelPrecio): void {
  const { ultimoDiaConPrecio } = hay;
  if (delMismoDestino(nuevo, hay).some((p) => p.vigenteDesde === nuevo.vigenteDesde)) {
    throw new PrecioRepetido();
  }
  if (ultimoDiaConPrecio !== null && nuevo.vigenteDesde <= ultimoDiaConPrecio) {
    throw new PrecioConTrabajoAnotado(sumarDias(ultimoDiaConPrecio, 1));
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
