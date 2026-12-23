/**
 * La línea de precios de cada finca (§5.3): el general hasta su primer precio propio y, desde ahí, los propios. Aquí se
 * decide contra qué se compara un precio para saber si es una rebaja.
 */
import type { Rebaja } from './mensajes-de-rebaja.js';
import { sumarDias } from './periodos-de-planilla.js';
import { enDiezmilesimas, precioQueRige, type DestinoDelPrecio, type PrecioVigente } from './reglas-de-precio.js';

export interface PreciosQueSeMiden {
  hoy: string;
  /** Los vigentes de la forma. */
  propios: readonly PrecioVigente[];
  /** Los de las formas inactivadas que esta sustituye. */
  sustituidos: readonly PrecioVigente[];
}

const esMenor = (uno: { precio: string }, otro: { precio: string }) =>
  enDiezmilesimas(uno.precio) < enDiezmilesimas(otro.precio);

function elMayor(precios: readonly (PrecioVigente | null)[]): PrecioVigente | null {
  return precios.reduce<PrecioVigente | null>(
    (mayor, precio) => (precio !== null && (mayor === null || esMenor(mayor, precio)) ? precio : mayor),
    null,
  );
}

/** El mayor de los que rigen para ese destino; el general se mide también contra los de cada finca. */
function mayorQueRige(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): PrecioVigente | null {
  const formas = [...new Set(precios.map((p) => p.formaDeLaborId))];
  const fincas = destino.localidadId === null ? precios.map((p) => p.localidadId) : [destino.localidadId];
  return elMayor(
    formas.flatMap((formaDeLaborId) =>
      [...new Set(fincas)].map((localidadId) => precioQueRige(precios, { ...destino, formaDeLaborId, localidadId })),
    ),
  );
}

/**
 * Lo que la gente alcanzaría a cobrar con las formas sustituidas: lo que rige desde hoy (o desde la fecha, si es
 * posterior) y las alzas que quedaron cargadas para después.
 */
function mayorDeLasSustituidas({ sustituidos, hoy }: PreciosQueSeMiden, destino: DestinoDelPrecio) {
  const desde = destino.fecha > hoy ? destino.fecha : hoy;
  const despues = sustituidos.map((p) => p.vigenteDesde).filter((fecha) => fecha > desde);
  return elMayor([desde, ...despues].map((fecha) => mayorQueRige(sustituidos, { ...destino, fecha })));
}

/** Los generales desde la fecha que un precio de finca le taparía, hasta el siguiente propio de esa finca. */
function generalesQueTaparia(propios: readonly PrecioVigente[], destino: DestinoDelPrecio): PrecioVigente[] {
  const { localidadId, fecha } = destino;
  if (localidadId === null) return [];
  const deLaFinca = propios.filter((p) => p.localidadId === localidadId).map((p) => p.vigenteDesde);
  if (deLaFinca.some((desde) => desde <= fecha)) return [];
  const hasta = deLaFinca.sort()[0];
  return propios.filter(
    (p) => p.localidadId === null && p.vigenteDesde >= fecha && (hasta === undefined || p.vigenteDesde < hasta),
  );
}

/**
 * El precio contra el que se compara uno de ese destino desde esa fecha. Con fecha futura, lo que rige la víspera; desde
 * hoy o hacia atrás, lo que rige en su fecha y los generales que empezaron después, hasta hoy. Si no rige nada, las
 * formas sustituidas.
 */
export function precioDeReferencia(precios: PreciosQueSeMiden, destino: DestinoDelPrecio): PrecioVigente | null {
  const { propios, hoy } = precios;
  const esFuturo = destino.fecha > hoy;
  const fecha = esFuturo ? sumarDias(destino.fecha, -1) : destino.fecha;
  const rige = precioQueRige(propios, { ...destino, fecha });
  const yaVigentes = esFuturo ? [] : generalesQueTaparia(propios, destino).filter((p) => p.vigenteDesde <= hoy);
  return elMayor([rige ?? mayorDeLasSustituidas(precios, destino), ...yaVigentes]);
}

/** Los generales mayores, ya cargados para después, que no le llegarán a la finca: solo se avisan. */
export function generalesQueNoLeAplican({ propios, hoy }: PreciosQueSeMiden, nuevo: PrecioVigente): PrecioVigente[] {
  const destino = { ...nuevo, fecha: nuevo.vigenteDesde };
  return generalesQueTaparia(propios, destino).filter((p) => p.vigenteDesde > hoy && esMenor(nuevo, p));
}

const fincasDe = (precios: readonly PrecioVigente[]) => [
  ...new Set(precios.map((p) => p.localidadId).filter((id): id is string => id !== null)),
];

/**
 * Las fincas cuyo primer precio propio empieza después del general, sin otro general en medio, es menor y no tiene
 * motivo: cobrarían el alza y luego bajarían.
 */
export function fincasQueBajarian(propios: readonly PrecioVigente[], general: PrecioVigente): Rebaja[] {
  const primeros = fincasDe(propios).map(
    (finca) =>
      propios.filter((p) => p.localidadId === finca).sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde))[0]!,
  );
  const hayOtroEnMedio = (hasta: string) =>
    propios.some((p) => p.localidadId === null && p.vigenteDesde > general.vigenteDesde && p.vigenteDesde < hasta);
  return primeros
    .filter((p) => p.vigenteDesde > general.vigenteDesde && !hayOtroEnMedio(p.vigenteDesde))
    .filter((p) => p.motivo === null && esMenor(p, general))
    .map((precio) => ({ precio, referencia: general }));
}

/** Las fincas que, con un precio propio menor desde ese día o antes, no reciben el general que se pone. */
export function fincasQueNoCambian(propios: readonly PrecioVigente[], general: PrecioVigente): PrecioVigente[] {
  const { formaDeLaborId, vigenteDesde: fecha } = general;
  return fincasDe(propios)
    .map((localidadId) => precioQueRige(propios, { formaDeLaborId, localidadId, fecha }))
    .filter((p): p is PrecioVigente => p !== null && p.localidadId !== null && esMenor(p, general));
}

/** El precio que ese se compara, si es mayor y no hay motivo que lo explique. */
function rebajaSinMotivo(precios: PreciosQueSeMiden, precio: PrecioVigente): PrecioVigente | null {
  if (precio.motivo !== null) return null;
  const propios = precios.propios.filter((p) => p.id !== precio.id);
  const referencia = precioDeReferencia({ ...precios, propios }, { ...precio, fecha: precio.vigenteDesde });
  return referencia !== null && esMenor(precio, referencia) ? referencia : null;
}

/** Los precios que al anular ese quedarían como rebajas sin motivo (y hoy no lo son). */
export function rebajasQueDejaria(precios: PreciosQueSeMiden, anuladoId: string): Rebaja[] {
  const propios = precios.propios.filter((p) => p.id !== anuladoId);
  return propios.flatMap((precio) => {
    if (rebajaSinMotivo(precios, precio)) return [];
    const referencia = rebajaSinMotivo({ ...precios, propios }, precio);
    return referencia ? [{ precio, referencia }] : [];
  });
}
