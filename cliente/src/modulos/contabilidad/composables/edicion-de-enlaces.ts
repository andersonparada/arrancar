import { avisoDeLaCuentaAnterior } from './ayudas-de-enlaces';
import { nombreDeFila } from './nombre-de-fila';
import type { Cuenta } from '../servicios/cuentas.api';
import type { Enlace, LlaveDeEnlace, RolDeEnlace } from '../servicios/enlaces.api';

/** El orden de los encabezados; lo que no esté aquí va antes de los enlaces que ya estaban guardados. */
const ORDEN = [
  'contabilidad',
  'libro-de-compras',
  'libro-de-ventas',
  'cuentas-por-cobrar',
  'cuentas-por-pagar',
  'bancos',
  'caja-chica',
  'cuentas-por-liquidar',
  'planilla',
  'activos-fijos',
  'inventarios',
  'cultivos',
  'multimoneda',
];

/** Un rol que ya no pide ningún módulo activo: solo sale por lo enlazado, así que no le falta ninguna cuenta. */
const soloGuardado = (rol: RolDeEnlace): boolean => rol.grupo.clave === 'guardados';

/** Una fila de enlace: un rol entero o uno de los registros de otro módulo (cuenta bancaria, concepto…). */
export interface FilaDeEnlace {
  /** Id del registro del otro módulo; `null` = rige para todo el rol. */
  llave: string | null;
  nombre: string;
  enlace: Enlace | null;
  /** El registro ya no lo ofrece su módulo (se borró o el módulo se desactivó), pero el enlace sigue. */
  huerfana: boolean;
  /** Le falta cuenta y la necesita. */
  falta: boolean;
  /** Qué pasa sin cuenta propia, cuando el servidor lo dice para esta llave. */
  siFalta?: string;
}

export interface GrupoDeRoles {
  clave: string;
  nombre: string;
  roles: RolDeEnlace[];
}

const posicionDe = (clave: string): number => {
  if (clave === 'guardados') return ORDEN.length + 1;
  const posicion = ORDEN.indexOf(clave);
  return posicion < 0 ? ORDEN.length : posicion;
};

/** Los roles bajo el encabezado que manda el servidor, en el orden de los módulos y por nombre dentro de cada grupo. */
export function agruparPorModulo(roles: RolDeEnlace[]): GrupoDeRoles[] {
  const grupos = new Map<string, GrupoDeRoles>();
  for (const rol of roles) {
    const grupo = grupos.get(rol.grupo.clave) ?? { ...rol.grupo, roles: [] };
    grupos.set(grupo.clave, { ...grupo, roles: [...grupo.roles, rol] });
  }
  return [...grupos.values()]
    .sort((a, b) => posicionDe(a.clave) - posicionDe(b.clave))
    .map((grupo) => ({ ...grupo, roles: [...grupo.roles].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }));
}

/** Los registros del otro módulo de un rol; `null` si no se pudieron traer (no es lo mismo que no tener ninguno). */
export type LlavesDelRol = LlaveDeEnlace[] | null;

const siFaltaDe = (rol: RolDeEnlace, llave: string): string | undefined => rol.cuentasPorLlave?.[llave]?.siFalta;

/** Las llaves activas sin enlace propio que lo necesitan: las que tienen otra regla no cuentan. */
const llavesSinEnlace = (rol: RolDeEnlace, llaves: LlavesDelRol): LlaveDeEnlace[] =>
  (llaves ?? []).filter(
    (llave) => llave.activo && !enlaceDe(rol, llave.llave) && siFaltaDe(rol, llave.llave) === undefined,
  );

const enlaceDe = (rol: RolDeEnlace, llave: string | null): Enlace | null =>
  rol.enlaces.find((enlace) => enlace.llave === llave) ?? null;

const exigeCadaLlave = (rol: RolDeEnlace): boolean =>
  !rol.opcional && !rol.segunOperacion && !rol.generalObligatoria && !soloGuardado(rol);

/** Una fila por cada registro que el otro módulo ofrece (los inactivos solo si ya tienen enlace). */
function filasDeLlaves(rol: RolDeEnlace, llaves: LlavesDelRol): FilaDeEnlace[] {
  const general = enlaceDe(rol, null);
  return (llaves ?? [])
    .filter((llave) => llave.activo || enlaceDe(rol, llave.llave))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((llave) => {
      const enlace = enlaceDe(rol, llave.llave);
      const siFalta = siFaltaDe(rol, llave.llave);
      return {
        llave: llave.llave,
        nombre: nombreDeFila(rol, llave.nombre),
        enlace,
        huerfana: false,
        falta: !enlace && !general && siFalta === undefined && exigeCadaLlave(rol),
        siFalta,
      };
    });
}

/** Los enlaces cuyo registro ya no ofrece su módulo; sin la lista de registros no se puede saber, así que no hay. */
const filasHuerfanas = (rol: RolDeEnlace, llaves: LlavesDelRol): FilaDeEnlace[] =>
  rol.enlaces
    .filter((enlace) => llaves !== null && enlace.llave !== null && !llaves.some((l) => l.llave === enlace.llave))
    .map((enlace) => ({
      llave: enlace.llave,
      nombre: nombreDeFila(rol, enlace.llaveNombre ?? 'Registro desconocido'),
      enlace,
      huerfana: true,
      falta: false,
    }));

/** Las filas de un rol: la general y, si lleva llave, una por cada registro del otro módulo y los enlaces huérfanos. */
export function filasDeRol(rol: RolDeEnlace, llaves: LlavesDelRol): FilaDeEnlace[] {
  const general = enlaceDe(rol, null);
  if (!rol.admiteLlave)
    return [
      { llave: null, nombre: rol.nombre, enlace: general, huerfana: false, falta: faltantesDelRol(rol, llaves) > 0 },
    ];
  const filaGeneral: FilaDeEnlace = {
    llave: null,
    nombre: 'Todos (cuando no hay una cuenta específica)',
    enlace: general,
    huerfana: false,
    falta: general === null && faltantesDelRol(rol, llaves) > 0,
  };
  const deLlaves = [...filasDeLlaves(rol, llaves), ...filasHuerfanas(rol, llaves)];
  return rol.llaveObligatoria ? deLlaves : [filaGeneral, ...deLlaves];
}

/** Cuántos registros conocidos del rol tienen enlace propio; un enlace huérfano no cubre nada. */
const registrosCubiertos = (rol: RolDeEnlace, llaves: LlaveDeEnlace[]): number =>
  // Una llave con su propia regla sin enlace (`siFalta`) no cubre lo demás del rol: la general sigue haciendo falta.
  llaves.filter((llave) => enlaceDe(rol, llave.llave) && siFaltaDe(rol, llave.llave) === undefined).length;

const nuncaFalta = (rol: RolDeEnlace): boolean => Boolean(rol.opcional || rol.segunOperacion) || soloGuardado(rol);

/**
 * Cuántas cuentas faltan por elegir en un rol. Un rol opcional nunca falta (sin enlace se contabiliza con otra regla).
 * Un rol con llave sin cuenta general falta por cada registro sin enlace. Si no queda ninguno por cubrir, solo está
 * completo cuando algún registro conocido tiene enlace; si el módulo no ofrece registros, o no se pudieron traer (no
 * se puede comprobar), falta la cuenta general, porque la búsqueda terminaría en `falta_enlace`.
 */
export function faltantesDelRol(rol: RolDeEnlace, llaves: LlavesDelRol): number {
  if (nuncaFalta(rol)) return 0;
  if (!rol.admiteLlave) return rol.enlaces.length === 0 ? 1 : 0;
  if (rol.llaveObligatoria && llaves !== null) return llavesSinEnlace(rol, llaves).length;
  if (rol.enlaces.some((enlace) => enlace.llave === null)) return 0;
  return faltantesSinGeneral(rol, llaves);
}

/** Un rol con llave y sin cuenta general: cuántas cuentas faltan según los registros conocidos. */
function faltantesSinGeneral(rol: RolDeEnlace, llaves: LlavesDelRol): number {
  if (rol.generalObligatoria || llaves === null) return 1;
  const sinEnlace = llavesSinEnlace(rol, llaves).length;
  if (sinEnlace > 0) return sinEnlace;
  return registrosCubiertos(rol, llaves) === 0 ? 1 : 0;
}

const YA_CONTABILIZADO = ' Lo ya contabilizado no cambia.';
/** La regla que reemplaza a la cuenta quitada también necesita su enlace. */
const SIN_LA_OTRA_CUENTA =
  ' Si la cuenta que se usa en su lugar tampoco está enlazada, lo que llegue quedará por contabilizar hasta que la enlace.';

/** Lo que pasa con lo que llegue de los módulos si se quita el enlace de la fila, según las reglas de búsqueda. */
export function consecuenciaDeQuitar(rol: RolDeEnlace, fila: FilaDeEnlace): string {
  const consecuencia = fila.siFalta
    ? `Sin cuenta propia, ${fila.siFalta}.${SIN_LA_OTRA_CUENTA}${YA_CONTABILIZADO}`
    : consecuenciaSinOtraRegla(rol, fila);
  return consecuencia + correccionesDe(rol, fila);
}

const correccionesDe = (rol: RolDeEnlace, { enlace }: FilaDeEnlace): string =>
  enlace ? avisoDeLaCuentaAnterior(rol.rol, { codigo: enlace.cuentaCodigo, nombre: enlace.cuentaNombre }) : '';

function consecuenciaSinOtraRegla(rol: RolDeEnlace, fila: FilaDeEnlace): string {
  if (rol.opcional)
    return `Sin esta cuenta, ${rol.siFalta ?? 'el hecho se contabiliza con otra regla'}.${SIN_LA_OTRA_CUENTA}${YA_CONTABILIZADO}`;
  const general = enlaceDe(rol, null);
  if (fila.llave !== null && general)
    return `Lo de este registro pasará a usar la cuenta general ${general.cuentaCodigo} ${general.cuentaNombre}.${YA_CONTABILIZADO}`;
  if (fila.llave !== null)
    return `Lo de este registro quedará por contabilizar con un error hasta que tenga cuenta; los demás registros siguen igual.${YA_CONTABILIZADO}`;
  if (fila.llave === null && rol.enlaces.some((enlace) => enlace.llave !== null))
    return `Los registros con cuenta propia siguen igual. Los demás quedarán por contabilizar con error hasta que tengan cuenta.${YA_CONTABILIZADO}`;
  return `Lo que llegue de los módulos para este rol quedará por contabilizar con un error hasta que lo enlace de nuevo.${YA_CONTABILIZADO}`;
}

/**
 * Un rol «según la operación» sin cuenta: no se exige, pero su primer hecho quedaría en `falta_enlace`. Con llave y sin
 * cuenta general, lo está si no se pudo traer la lista de registros o si queda algún registro activo sin enlace.
 */
export function sinElegirSegunOperacion(rol: RolDeEnlace, llaves: LlavesDelRol = null): boolean {
  if (!rol.segunOperacion || soloGuardado(rol)) return false;
  if (!rol.admiteLlave || rol.enlaces.some((enlace) => enlace.llave === null)) return rol.enlaces.length === 0;
  return rol.enlaces.length === 0 || llaves === null || llavesSinEnlace(rol, llaves).length > 0;
}

/** Las cuentas de un rol que siguen sin elegir: las que faltan o, si es «según la operación», una. */
export const sinElegirDelRol = (rol: RolDeEnlace, llaves: LlavesDelRol): number =>
  faltantesDelRol(rol, llaves) || (sinElegirSegunOperacion(rol, llaves) ? 1 : 0);

export interface PendientesDeEnlaces {
  hacenFalta: number;
  soloSiLasUsa: number;
}

/** Las cuentas sin elegir, separadas según la marca de su rol. */
export function contarPendientes(
  roles: RolDeEnlace[],
  llavesPorRol: Record<string, LlavesDelRol>,
): PendientesDeEnlaces {
  const sumar = (haceFalta: boolean) =>
    roles
      .filter((rol) => rol.haceFalta === haceFalta)
      .reduce((suma, rol) => suma + sinElegirDelRol(rol, llavesPorRol[rol.rol] ?? null), 0);
  return { hacenFalta: sumar(true), soloSiLasUsa: sumar(false) };
}

const cuentas = (n: number): string => `${n} ${n === 1 ? 'cuenta' : 'cuentas'}`;

/** El aviso de arriba: cuántas hacen falta y, aparte, cuántas más solo si las usa. */
export function resumenDeEnlaces({ hacenFalta, soloSiLasUsa }: PendientesDeEnlaces): string {
  const mas = `${soloSiLasUsa} más, solo si las usa`;
  if (hacenFalta > 0) {
    const verbo = hacenFalta === 1 ? 'Hace falta' : 'Hacen falta';
    const aparte = soloSiLasUsa > 0 ? `, y ${mas}` : '';
    return `${verbo} ${cuentas(hacenFalta)}${aparte}.`;
  }
  if (soloSiLasUsa === 0) return 'Todos los roles tienen su cuenta.';
  return `No falta ninguna de las que hacen falta. Sin elegir, solo si las usa: ${cuentas(soloSiLasUsa)}.`;
}

export interface BloqueDeEnlaces {
  /** `null` = la lista completa, sin separar. */
  titulo: string | null;
  grupos: GrupoDeRoles[];
}

/** Lo que se muestra: todo por módulo o, al pedir solo lo que falta, primero lo que hace falta y aparte lo demás. */
export function bloquesDeEnlaces(
  roles: RolDeEnlace[],
  llaves: Record<string, LlavesDelRol>,
  soloFaltantes: boolean,
): BloqueDeEnlaces[] {
  if (!soloFaltantes) return roles.length ? [{ titulo: null, grupos: agruparPorModulo(roles) }] : [];
  const pendientes = roles.filter((rol) => sinElegirDelRol(rol, llaves[rol.rol] ?? null) > 0);
  return [
    { titulo: 'Hacen falta', grupos: agruparPorModulo(pendientes.filter((rol) => rol.haceFalta)) },
    { titulo: 'Solo si las usa', grupos: agruparPorModulo(pendientes.filter((rol) => !rol.haceFalta)) },
  ].filter((bloque) => bloque.grupos.length > 0);
}

/** Los roles de auxiliar que usan la cuenta: si deja de ser de control, el auxiliar queda sin su cuenta de control. */
export function rolesDeAuxiliarDeLaCuenta(roles: RolDeEnlace[], cuentaId: string): string[] {
  return roles
    .filter((rol) => rol.esDeAuxiliar && rol.enlaces.some((enlace) => enlace.cuentaId === cuentaId))
    .map((rol) => rol.nombre)
    .sort((a, b) => a.localeCompare(b, 'es'));
}

/** Las cuentas que se pueden enlazar (de detalle y activas), por nombre. */
export function cuentasEnlazables(cuentas: Cuenta[]): Cuenta[] {
  return cuentas
    .filter((cuenta) => cuenta.esDeDetalle && cuenta.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
