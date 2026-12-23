import { cumpleModulos } from '../acceso/requisito-de-modulos';
import type { DefinicionModuloCliente, PasoDeGuia } from '../tipos';
import { esRutaInterna, fraseDeQuien } from './ayuda-de-pantalla';
import type { EstadoDeLaGuia } from './estado-de-la-guia';

/** Nombre con que se ve cada grupo de la guía. Crece con cada módulo que suma su grupo. */
export const TITULOS_DE_GRUPOS: Record<PasoDeGuia['grupo'], string> = {
  'configurar-empresa': 'Configurar la empresa',
};

/** Lo que dice la ruta de un paso para llevar a la empresa con la que se trabaja. */
const EMPRESA_ACTIVA = ':empresaActiva';

/** Módulos que siempre están: no se anuncian como «sus módulos». */
const MODULOS_BASE = ['core', 'empresas'];

export type EstadoDelPaso = 'hecho' | 'pendiente' | 'omitido' | 'desconocido' | 'informativo' | 'aviso';

export interface PasoVisible {
  clave: string;
  titulo: string;
  porQue: string;
  tipo: PasoDeGuia['tipo'];
  estado: EstadoDelPaso;
  ruta?: string;
  destino?: string;
  opcional: boolean;
  /** Texto extra de los pasos informativos (módulos de la cuenta y soporte). */
  detalle?: string;
}

export interface GrupoDeLaGuia {
  clave: PasoDeGuia['grupo'];
  titulo: string;
  pasos: PasoVisible[];
  /** Pasos de verdad (sin los opcionales ni los informativos) que ya están hechos u omitidos. */
  listos: number;
  total: number;
  /** Todo lo que cuenta está hecho u omitido: el grupo se pliega solo. */
  lista: boolean;
  /** Avisos fijos del grupo (pasos `aviso` y los marcados `fijo`): van fuera de `pasos`, nunca se ocultan ni se pliegan. */
  avisos: PasoVisible[];
}

/** Lo que el usuario puede hacer y lo que dijo el servidor; lo único que hace falta para armar la guía. */
export interface EntornoDeLaGuia {
  puede: (permiso: string) => boolean;
  moduloActivo: (clave: string) => boolean;
  empresaId: string | null;
  /** Lo que respondió el servidor, por clave; `null` si no llegó (falló o no se pidió). */
  avance: ReadonlyMap<string, boolean | null> | null;
  estado: EstadoDeLaGuia;
  /** `core.ayuda.contacto_de_soporte` de la sesión. */
  contacto: string | undefined;
  nombresDeModulos: string[];
}

/** Convierte la respuesta del servidor en un mapa por clave. */
export function avanceComoMapa(pasos: { clave: string; hecho: boolean | null }[]): Map<string, boolean | null> {
  return new Map(pasos.map((paso) => [paso.clave, paso.hecho]));
}

type Capacidades = Pick<EntornoDeLaGuia, 'puede' | 'moduloActivo'>;

/** Un paso con condiciones de módulos (`sinModulo`, `requiereModulo`, `conAlgunModulo`) solo sale si se cumplen. */
function aplicaSegunModulos(paso: PasoDeGuia, entorno: Capacidades): boolean {
  if (paso.sinModulo && entorno.moduloActivo(paso.sinModulo)) return false;
  return cumpleModulos(paso, (clave) => entorno.moduloActivo(clave));
}

function pasosDeModulosActivos(modulos: readonly DefinicionModuloCliente[], entorno: Capacidades): PasoDeGuia[] {
  return modulos
    .filter((modulo) => entorno.moduloActivo(modulo.clave))
    .flatMap((modulo) => modulo.primerosPasos ?? [])
    .filter((paso) => (paso.permisos ?? []).every((permiso) => entorno.puede(permiso)))
    .filter((paso) => aplicaSegunModulos(paso, entorno));
}

/** Si el usuario podría ver algún paso con casilla y no opcional (sin mirar lo que dice el servidor): decide si hay guía, botón y petición del avance. */
export function hayPasosPosibles(modulos: readonly DefinicionModuloCliente[], entorno: Capacidades): boolean {
  return pasosDeModulosActivos(modulos, entorno).some(
    (paso) => paso.tipo !== 'informativo' && paso.tipo !== 'aviso' && paso.opcional !== true,
  );
}

/** `ausente`: el servidor no lo calculó porque el usuario no tiene todos sus permisos. */
function hechoDelServidor(claves: string[], avance: EntornoDeLaGuia['avance']): boolean | null | 'ausente' {
  if (avance === null) return null;
  const valores = claves.map((clave) => avance.get(clave));
  if (valores.some((valor) => valor === undefined)) return 'ausente';
  if (valores.some((valor) => valor === null)) return null;
  return valores.every((valor) => valor === true);
}

function estadoSegunElServidor(paso: PasoDeGuia, hecho: boolean | null, estado: EstadoDeLaGuia): EstadoDelPaso {
  if (hecho === null) return 'desconocido';
  if (hecho) return 'hecho';
  return paso.tipo === 'si-aplica' && estado.omitidos.includes(paso.clave) ? 'omitido' : 'pendiente';
}

function estadoDelPaso(paso: PasoDeGuia, entorno: EntornoDeLaGuia): EstadoDelPaso {
  if (paso.tipo === 'aviso')
    return hechoDelServidor(paso.clavesDelServidor ?? [], entorno.avance) === false ? 'aviso' : 'hecho';
  if (paso.tipo === 'informativo' || !paso.clavesDelServidor?.length) return 'informativo';
  const hecho = hechoDelServidor(paso.clavesDelServidor, entorno.avance);
  return hecho === 'ausente' ? 'informativo' : estadoSegunElServidor(paso, hecho, entorno.estado);
}

/** La ruta lista para el enlace; solo si es interna (S-9) y, si pide la empresa activa, hay una. */
function rutaDelPaso(paso: PasoDeGuia, empresaId: string | null): string | undefined {
  if (!esRutaInterna(paso.ruta)) return undefined;
  if (!paso.ruta.includes(EMPRESA_ACTIVA)) return paso.ruta;
  if (!empresaId) return undefined;
  const ruta = paso.ruta.replaceAll(EMPRESA_ACTIVA, encodeURIComponent(empresaId));
  return esRutaInterna(ruta) ? ruta : undefined;
}

function detalleDelPaso(paso: PasoDeGuia, entorno: EntornoDeLaGuia): string | undefined {
  if (paso.muestra !== 'modulos-y-soporte') return undefined;
  const lista = entorno.nombresDeModulos.length
    ? `Su cuenta tiene estos módulos: ${entorno.nombresDeModulos.join(', ')}. `
    : '';
  return `${lista}${fraseDeQuien('soporte', entorno.contacto)}`;
}

function pasoVisible(paso: PasoDeGuia, entorno: EntornoDeLaGuia): PasoVisible {
  return {
    clave: paso.clave,
    titulo: paso.titulo,
    porQue: paso.porQue,
    tipo: paso.tipo,
    estado: estadoDelPaso(paso, entorno),
    ruta: rutaDelPaso(paso, entorno.empresaId),
    destino: paso.destino,
    opcional: paso.opcional === true,
    detalle: detalleDelPaso(paso, entorno),
  };
}

/** Un aviso fiscal no se oculta ni se pliega con su grupo: sale en una franja fija arriba de la guía. */
const esFijo = (paso: PasoDeGuia): boolean => paso.tipo === 'aviso' || paso.fijo === true;
const sinCasilla = (paso: PasoVisible): boolean => paso.estado === 'informativo' || paso.estado === 'aviso';
const cuenta = (paso: PasoVisible): boolean => !sinCasilla(paso) && !paso.opcional;
const tieneCasilla = (paso: PasoVisible): boolean => !sinCasilla(paso);

function armarGrupo(clave: PasoDeGuia['grupo'], pasos: PasoVisible[], avisos: PasoVisible[]): GrupoDeLaGuia {
  const contables = pasos.filter(cuenta);
  const listos = contables.filter((paso) => paso.estado === 'hecho' || paso.estado === 'omitido').length;
  const total = contables.length;
  return {
    clave,
    titulo: TITULOS_DE_GRUPOS[clave],
    pasos,
    listos,
    total,
    lista: total > 0 && listos === total,
    avisos,
  };
}

/**
 * La guía que ve el usuario: los pasos de los módulos activos cuyos permisos tiene, ordenados, cruzados con el
 * avance del servidor y con lo que omitió. Un grupo sin ningún paso con casilla no se muestra (ni sus textos
 * informativos): quien no administra nada no ve la guía. El paso de localidades, si el servidor no lo calculó por
 * falta de permisos, queda informativo. Los avisos fijos viajan en `avisos` de cada grupo, aparte de sus pasos.
 */
export function juntarPasos(modulos: readonly DefinicionModuloCliente[], entorno: EntornoDeLaGuia): GrupoDeLaGuia[] {
  const pasos = pasosDeModulosActivos(modulos, entorno)
    .sort((a, b) => a.orden - b.orden)
    .map((paso) => ({ grupo: paso.grupo, visible: pasoVisible(paso, entorno), fijo: esFijo(paso) }))
    .filter((paso) => paso.visible.tipo !== 'aviso' || paso.visible.estado === 'aviso');
  const claves = Object.keys(TITULOS_DE_GRUPOS) as PasoDeGuia['grupo'][];
  return claves
    .map((clave) => {
      const del = pasos.filter((paso) => paso.grupo === clave);
      return armarGrupo(
        clave,
        del.filter((paso) => !paso.fijo).map((paso) => paso.visible),
        del.filter((paso) => paso.fijo).map((paso) => paso.visible),
      );
    })
    .filter((grupo) => grupo.pasos.some(tieneCasilla));
}

/** Nombres de los módulos activos de la cuenta, como los ve en el menú (sin los que siempre están). */
export function nombresDeModulosActivos(
  modulos: readonly DefinicionModuloCliente[],
  moduloActivo: (clave: string) => boolean,
): string[] {
  const nombres = modulos
    .filter((modulo) => !MODULOS_BASE.includes(modulo.clave) && moduloActivo(modulo.clave))
    .map((modulo) => modulo.menu.find((grupo) => !grupo.soloSuperacceso)?.titulo)
    .filter((nombre): nombre is string => nombre !== undefined);
  return [...new Set(nombres)];
}
