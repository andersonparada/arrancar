import {
  MotivoDeRebajaObligatorio,
  PrecioConTrabajoAnotado,
  PrecioDeLaborInvalido,
  PrecioPosteriorMenor,
  PrecioRepetido,
  RebajaHaciaAtras,
} from './errores-de-labor.js';
import { sumarDias } from './periodos-de-planilla.js';

const FORMA_DEL_PRECIO = /^\d{1,10}(\.\d{1,4})?$/;
const MOTIVO_MINIMO = 10;

/** Un precio vigente (no anulado). */
export interface PrecioVigente {
  id: string;
  formaDeLaborId: string;
  /** Nulo: precio general. */
  localidadId: string | null;
  precio: string;
  vigenteDesde: string;
  /** Solo lo llevan las rebajas. */
  motivo: string | null;
}

export interface DestinoDelPrecio {
  formaDeLaborId: string;
  localidadId: string | null;
  fecha: string;
}

export interface PrecioPropuesto {
  precio: string;
  vigenteDesde: string;
  motivo: string | null;
}

/** El precio en diezmilésimas, sin pasar por `float`. @throws PrecioDeLaborInvalido */
export function enDiezmilesimas(precio: string): bigint {
  if (!FORMA_DEL_PRECIO.test(precio)) {
    throw new PrecioDeLaborInvalido('Escriba el precio como un número positivo con hasta cuatro decimales.');
  }
  const [entero = '0', decimales = ''] = precio.split('.');
  const valor = BigInt(entero) * 10_000n + BigInt(decimales.padEnd(4, '0'));
  if (valor <= 0n) throw new PrecioDeLaborInvalido('El precio debe ser mayor que cero.');
  return valor;
}

/** El de la finca con la vigencia más reciente que no pase de la fecha; si no hay, el general con la misma regla (§5.3). */
export function precioQueRige(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): PrecioVigente | null {
  const de = (localidadId: string | null) =>
    precios
      .filter((p) => p.formaDeLaborId === destino.formaDeLaborId && p.localidadId === localidadId)
      .filter((p) => p.vigenteDesde <= destino.fecha)
      .reduce<PrecioVigente | null>((r, p) => (r === null || p.vigenteDesde > r.vigenteDesde ? p : r), null);
  return (destino.localidadId === null ? null : de(destino.localidadId)) ?? de(null);
}

export interface LoQueHayDelPrecio {
  hoy: string;
  /** El precio contra el que se mide si es una rebaja. */
  referencia: string | null;
  ultimoDiaConPrecio: string | null;
  /** Los vigentes de la misma forma y finca. */
  mismos: readonly PrecioVigente[];
}

function exigirFechaLibre({ vigenteDesde }: PrecioPropuesto, { mismos, ultimoDiaConPrecio }: LoQueHayDelPrecio) {
  if (mismos.some((p) => p.vigenteDesde === vigenteDesde)) {
    throw new PrecioRepetido();
  }
  if (ultimoDiaConPrecio !== null && vigenteDesde <= ultimoDiaConPrecio) {
    throw new PrecioConTrabajoAnotado(sumarDias(ultimoDiaConPrecio, 1));
  }
}

/** Ponerlo antes de uno ya cargado y menor convertiría a ese en una rebaja sin motivo. */
function exigirSinRebajaEscondida(nuevo: PrecioPropuesto, { mismos }: LoQueHayDelPrecio): void {
  const escondida = mismos.find(
    (p) =>
      p.vigenteDesde > nuevo.vigenteDesde &&
      p.motivo === null &&
      enDiezmilesimas(p.precio) < enDiezmilesimas(nuevo.precio),
  );
  if (escondida) throw new PrecioPosteriorMenor(escondida.vigenteDesde);
}

/** ¿Es una rebaja? Si lo es, solo desde hoy y con su motivo (L5). */
export function revisarPrecioNuevo(nuevo: PrecioPropuesto, hay: LoQueHayDelPrecio): { esRebaja: boolean } {
  const valor = enDiezmilesimas(nuevo.precio);
  exigirFechaLibre(nuevo, hay);
  exigirSinRebajaEscondida(nuevo, hay);
  const esRebaja = hay.referencia !== null && valor < enDiezmilesimas(hay.referencia);
  if (!esRebaja) return { esRebaja };
  if (nuevo.vigenteDesde < hay.hoy) throw new RebajaHaciaAtras();
  if ((nuevo.motivo?.trim().length ?? 0) < MOTIVO_MINIMO) throw new MotivoDeRebajaObligatorio();
  return { esRebaja };
}
