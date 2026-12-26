/**
 * Lo que cada persona podía hacer en un momento, para reconstruirlo hacia atrás desde la auditoría (VU-P8). Cada dato
 * tiene una certeza: la auditoría no siempre permite saber si la persona lo tenía.
 */
export const NO = 0;
export const DUDA = 1;
export const SI = 2;
export type Certeza = typeof NO | typeof DUDA | typeof SI;

/** El rol que un cambio de la auditoría no dice cuál era. */
export const ROL_SIN_NOMBRAR = '';

export interface RolConocido {
  accesoTotal: Certeza;
  permisos: Map<string, Certeza>;
}

export interface PersonaConocida {
  activa: Certeza;
  enLaEmpresa: Certeza;
  directos: Map<string, Certeza>;
  roles: Map<string, Certeza>;
}

export interface EstadoDeAccesos {
  personas: Map<string, PersonaConocida>;
  roles: Map<string, RolConocido>;
}

/** Cómo está hoy una persona, tal como sale de la base. */
export interface PersonaHoy {
  usuarioId: string;
  activa: boolean;
  enLaEmpresa: boolean;
  directos: readonly string[];
  rolIds: readonly string[];
}

export interface RolHoy {
  rolId: string;
  accesoTotal: boolean;
  permisos: readonly string[];
}

export const certeza = (valor: boolean): Certeza => (valor ? SI : NO);

const todos = (claves: readonly string[]) => new Map<string, Certeza>(claves.map((clave) => [clave, SI]));

export const rolConocido = ({ accesoTotal, permisos }: Omit<RolHoy, 'rolId'>): RolConocido => ({
  accesoTotal: certeza(accesoTotal),
  permisos: todos(permisos),
});

export function estadoDeHoy(personas: readonly PersonaHoy[], roles: readonly RolHoy[]): EstadoDeAccesos {
  const conocida = ({ activa, enLaEmpresa, directos, rolIds }: PersonaHoy): PersonaConocida => ({
    activa: certeza(activa),
    enLaEmpresa: certeza(enLaEmpresa),
    directos: todos(directos),
    roles: todos(rolIds),
  });
  return {
    personas: new Map(personas.map((persona) => [persona.usuarioId, conocida(persona)])),
    roles: new Map(roles.map((rol) => [rol.rolId, rolConocido(rol)])),
  };
}

const mayor = (...certezas: Certeza[]) => Math.max(NO, ...certezas) as Certeza;
const menor = (...certezas: Certeza[]) => Math.min(...certezas) as Certeza;

/** Un rol del que no se sabe nada (ni existe ni consta que se eliminó) puede haber dado cualquier permiso. */
function loDaElRol(rol: RolConocido | undefined, permiso: string): Certeza {
  return rol ? mayor(rol.accesoTotal, rol.permisos.get(permiso) ?? NO) : DUDA;
}

/** Si tenía el permiso: directo, por un rol o por el acceso total de un rol. */
export function tenia(estado: EstadoDeAccesos, persona: PersonaConocida, permiso: string): Certeza {
  const porRol = [...persona.roles].map(([rolId, lo]) => menor(lo, loDaElRol(estado.roles.get(rolId), permiso)));
  return mayor(persona.directos.get(permiso) ?? NO, ...porRol);
}

/** Si podía autorizar en la empresa: activa, en ella y con el permiso. */
export function podia(estado: EstadoDeAccesos, persona: PersonaConocida, permiso: string): Certeza {
  return menor(persona.activa, persona.enLaEmpresa, tenia(estado, persona, permiso));
}
