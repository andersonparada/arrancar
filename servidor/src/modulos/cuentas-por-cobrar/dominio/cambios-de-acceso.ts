/** Traduce cada entrada de la auditoría de accesos al dato que cambió, para poder deshacerlo (VU-P8). */
import {
  DUDA,
  NO,
  ROL_SIN_NOMBRAR,
  SI,
  rolConocido,
  type Certeza,
  type EstadoDeAccesos,
  type RolConocido,
} from './estado-de-accesos.js';

/** Una entrada de la auditoría, tal como se guardó. */
export interface CambioDeAcceso {
  recurso: string;
  accion: string;
  registroId: string;
  anterior: Record<string, unknown> | null;
  /** Instante con todos sus decimales: lo de una misma transacción comparte el mismo. */
  momento: string;
}

/** Lo que se está buscando: la empresa afectada y los permisos que importan. */
export interface Interes {
  empresaId: string;
  permisos: readonly string[];
}

/** Un dato del estado que un cambio dio o quitó. `identificado` es falso si la entrada no dice cuál. */
export interface Dato {
  leer(): Certeza;
  escribir(valor: Certeza): void;
  seDio: boolean;
  identificado: boolean;
}

interface Contexto {
  estado: EstadoDeAccesos;
  cambio: CambioDeAcceso;
  interes: Interes;
}

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor ? valor : null);

const enMapa = (mapa: Map<string, Certeza>, clave: string) => ({
  leer: () => mapa.get(clave) ?? NO,
  escribir: (valor: Certeza) => void mapa.set(clave, valor),
});

const personaDe = ({ estado, cambio }: Contexto) => estado.personas.get(cambio.registroId);

function deUsuario(contexto: Contexto): Dato[] {
  const persona = personaDe(contexto);
  const { accion } = contexto.cambio;
  if (!persona || (accion !== 'inactivar' && accion !== 'reactivar')) return [];
  const leer = () => persona.activa;
  const escribir = (valor: Certeza) => void (persona.activa = valor);
  return [{ leer, escribir, seDio: accion === 'reactivar', identificado: true }];
}

function deEmpresa(contexto: Contexto): Dato[] {
  const persona = personaDe(contexto);
  const empresaId = texto(contexto.cambio.anterior?.empresaId);
  if (!persona || (empresaId && empresaId !== contexto.interes.empresaId)) return [];
  const leer = () => persona.enLaEmpresa;
  const escribir = (valor: Certeza) => void (persona.enLaEmpresa = valor);
  return [{ leer, escribir, seDio: contexto.cambio.accion === 'asignar', identificado: empresaId !== null }];
}

function deRolDelUsuario(contexto: Contexto): Dato[] {
  const persona = personaDe(contexto);
  if (!persona) return [];
  const rolId = texto(contexto.cambio.anterior?.rolId);
  const dato = enMapa(persona.roles, rolId ?? ROL_SIN_NOMBRAR);
  return [{ ...dato, seDio: contexto.cambio.accion === 'asignar', identificado: rolId !== null }];
}

/** Los permisos que la entrada toca: el que nombra o, si no nombra ninguno, todos los que interesan. */
function permisosTocados({ cambio, interes }: Contexto, mapa: Map<string, Certeza>): Dato[] {
  const permiso = texto(cambio.anterior?.permiso);
  const tocados = permiso ? interes.permisos.filter((uno) => uno === permiso) : interes.permisos;
  const seDio = cambio.accion === 'asignar';
  return tocados.map((uno) => ({ ...enMapa(mapa, uno), seDio, identificado: permiso !== null }));
}

function deAccesoTotal(rol: RolConocido, { cambio }: Contexto): Dato[] {
  const leer = () => rol.accesoTotal;
  const escribir = (valor: Certeza) => void (rol.accesoTotal = valor);
  return [{ leer, escribir, seDio: cambio.accion === 'asignar', identificado: true }];
}

function deRol(contexto: Contexto): Dato[] {
  const rol = contexto.estado.roles.get(contexto.cambio.registroId);
  if (!rol) return [];
  return contexto.cambio.anterior?.accesoTotal === true
    ? deAccesoTotal(rol, contexto)
    : permisosTocados(contexto, rol.permisos);
}

const POR_RECURSO: Record<string, (contexto: Contexto) => Dato[]> = {
  'core.usuarios': deUsuario,
  'core.empresas-de-usuario': deEmpresa,
  'core.roles-de-usuario': deRolDelUsuario,
  'core.permisos-de-usuario': (contexto) => {
    const persona = personaDe(contexto);
    return persona ? permisosTocados(contexto, persona.directos) : [];
  },
  'core.permisos-de-rol': deRol,
};

/** Devuelve el rol eliminado con lo que daba; si la entrada no lo dice, queda sin saberse. */
function revivirRol({ estado, cambio }: Contexto): void {
  const { accesoTotal, permisos } = cambio.anterior ?? {};
  if (!Array.isArray(permisos)) return;
  estado.roles.set(cambio.registroId, rolConocido({ accesoTotal: accesoTotal === true, permisos }));
}

/** Los datos que el cambio tocó. La eliminación de un rol se deshace de una vez: no le quita nada a nadie. */
export function datosDe(contexto: Contexto): Dato[] {
  const { recurso, accion } = contexto.cambio;
  if (recurso === 'core.roles' && accion === 'eliminar') {
    revivirRol(contexto);
    return [];
  }
  return POR_RECURSO[recurso]?.(contexto) ?? [];
}

/** Deja el dato como estaba antes del cambio; si no se sabe qué se quitó, queda en duda. */
export function deshacer({ leer, escribir, seDio, identificado }: Dato): void {
  if (!identificado) escribir(Math.max(leer(), DUDA) as Certeza);
  else escribir(seDio ? NO : SI);
}
