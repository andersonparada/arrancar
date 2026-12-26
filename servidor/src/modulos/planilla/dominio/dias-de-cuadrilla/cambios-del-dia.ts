import { llaveDelLugar, type LugarDeTarjeta } from './lugar-de-la-tarjeta.js';

/** Qué cambia al corregir un día (§8.2): solo se reemplaza lo distinto, por tarjeta y por persona. */

export interface TarjetaComparable {
  id: string;
  formaDeLaborId: string;
  textoDelLugar: string | null;
  lugar?: LugarDeTarjeta | null;
  generalElegido: boolean;
  cadaUnoEnLoSuyo: boolean;
  orden: number;
  modoDeCantidad: string | null;
  totalDelGrupo: string | null;
}

export interface AsistenciaComparable {
  trabajadorId: string;
  situacion: string;
  parte: string;
  causaDelDiaIncompleto: string | null;
  horas: string | null;
  horasExtra: string | null;
  conSueldo: boolean;
  parteDeLaJornada?: string | null;
}

export interface RenglonComparable {
  tarjetaId: string;
  parte: string;
  horas: string | null;
  cantidad: string | null;
  precio: string | null;
  precioPendiente: boolean;
  usaJornalDeLaPersona: boolean;
}

export interface PersonaComparable {
  asistencia: AsistenciaComparable;
  renglones: RenglonComparable[];
}

const numero = (texto: string | null) => (texto === null ? null : Number(texto));

/** La labor y el lugar: lo que hace que una tarjeta sea la misma y conserve su fila. */
const llaveDe = ({ formaDeLaborId, textoDelLugar, lugar, cadaUnoEnLoSuyo }: TarjetaComparable) =>
  JSON.stringify([formaDeLaborId, lugar ? llaveDelLugar(lugar) : textoDelLugar, cadaUnoEnLoSuyo]);

const mismosDatos = (a: TarjetaComparable, b: TarjetaComparable) =>
  a.orden === b.orden &&
  a.modoDeCantidad === b.modoDeCantidad &&
  numero(a.totalDelGrupo) === numero(b.totalDelGrupo) &&
  a.generalElegido === b.generalElegido;

export interface CambiosDeTarjetas<T> {
  /** Las escritas, en su orden, con el identificador de la fila que conservan. */
  escritas: T[];
  agregadas: T[];
  /** Las que conservan su fila pero cambian de orden, de total o de la marca de trabajo general. */
  cambiadas: T[];
  retiradas: string[];
}

export function emparejarTarjetas<T extends TarjetaComparable>(guardadas: T[], nuevas: T[]): CambiosDeTarjetas<T> {
  const libres = [...guardadas];
  const cambios: CambiosDeTarjetas<T> = { escritas: [], agregadas: [], cambiadas: [], retiradas: [] };
  for (const nueva of nuevas) {
    const iguales = libres.filter((g) => llaveDe(g) === llaveDe(nueva));
    const suya = iguales.find((g) => g.orden === nueva.orden) ?? iguales[0];
    if (!suya) {
      cambios.agregadas.push(nueva);
      cambios.escritas.push(nueva);
      continue;
    }
    libres.splice(libres.indexOf(suya), 1);
    // El texto de una siembra se arma al anotarla: la que se conserva se queda con el suyo.
    const conservada = { ...nueva, id: suya.id, ...(suya.lugar ? { textoDelLugar: suya.textoDelLugar } : {}) };
    cambios.escritas.push(conservada);
    if (!mismosDatos(suya, conservada)) cambios.cambiadas.push(conservada);
  }
  cambios.retiradas = libres.map(({ id }) => id);
  return cambios;
}

/** Lo que quien anota escribió de la persona. */
function loEscrito({ asistencia: a, renglones }: PersonaComparable): string {
  const suyos = renglones
    .map((r) => JSON.stringify([r.tarjetaId, numero(r.parte), numero(r.horas), numero(r.cantidad)]))
    .sort();
  const { situacion, causaDelDiaIncompleto: causa } = a;
  const delDiaCorto = numero(a.parteDeLaJornada ?? null);
  const suyo = [situacion, numero(a.parte), causa, numero(a.horas), numero(a.horasExtra), delDiaCorto];
  return JSON.stringify([...suyo, suyos]);
}

/** Además, con qué se le paga: un pendiente que ya se puede pagar también es un cambio. */
function loResuelto(persona: PersonaComparable): string {
  const pagos = persona.renglones
    .map((r) => JSON.stringify([r.tarjetaId, numero(r.precio), r.precioPendiente, r.usaJornalDeLaPersona]))
    .sort();
  return JSON.stringify([loEscrito(persona), persona.asistencia.conSueldo, pagos]);
}

export interface CambiosDePersonas<G, N> {
  /** Lo guardado que deja de valer. */
  retiradas: G[];
  agregadas: N[];
  /** Quienes ya están en una planilla y se quisieron cambiar o quitar. */
  tomadas: string[];
}

/**
 * A quien no cambió no se le toca nada. De quien ya está en una planilla solo importa lo escrito: un precio nuevo no lo
 * vuelve a abrir.
 */
export function compararPersonas<G extends PersonaComparable, N extends PersonaComparable>(
  { guardadas, nuevas }: { guardadas: G[]; nuevas: N[] },
  enPlanilla: ReadonlySet<string>,
): CambiosDePersonas<G, N> {
  const porId = new Map(nuevas.map((n) => [n.asistencia.trabajadorId, n]));
  const cambios: CambiosDePersonas<G, N> = { retiradas: [], agregadas: [], tomadas: [] };
  for (const guardada of guardadas) {
    const id = guardada.asistencia.trabajadorId;
    const nueva = porId.get(id);
    porId.delete(id);
    const firma = enPlanilla.has(id) ? loEscrito : loResuelto;
    if (nueva && firma(nueva) === firma(guardada)) continue;
    if (enPlanilla.has(id)) cambios.tomadas.push(id);
    cambios.retiradas.push(guardada);
    if (nueva) cambios.agregadas.push(nueva);
  }
  cambios.agregadas.push(...porId.values());
  return cambios;
}
