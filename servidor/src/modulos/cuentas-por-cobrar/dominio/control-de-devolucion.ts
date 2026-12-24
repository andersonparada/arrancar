/**
 * Cuándo una devolución con cheque o nota de débito necesita otra persona porque Bancos lleva aprobación de ese medio
 * (puntos 11 y 13 de la respuesta del representante, CXC-3b-R). Quien solo tiene un permiso no autoriza los casos que la
 * empresa reservó a quien aprueba.
 */
export interface ControlDeBancos {
  encendida: boolean;
  acumula: boolean;
  aprobadores: 0 | 1 | 2;
}

export interface PagoPorControlar {
  fecha: string;
  hoy: string;
  beneficiario: string;
  nombresDelCliente: readonly string[];
}

export interface ExigenciaDeBancos {
  soloAprobador: boolean;
}

/** Como compara Bancos los beneficiarios: sin tildes, mayúsculas ni espacios de más. */
const comparable = (nombre: string): string =>
  nombre.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** `null` si no hace falta otra persona por Bancos. */
export function exigenciaDeBancos(control: ControlDeBancos, pago: PagoPorControlar): ExigenciaDeBancos | null {
  if (!control.encendida) return null;
  const aTercero = !pago.nombresDelCliente.map(comparable).includes(comparable(pago.beneficiario));
  const forzada = control.acumula && (pago.fecha < pago.hoy || aTercero);
  if (control.aprobadores === 0 && !forzada) return null;
  return { soloAprobador: control.aprobadores === 2 || aTercero };
}

const DEVOLVER = 'cuentas-por-cobrar.devoluciones.crear';
const APROBAR = 'bancos.solicitudes.aprobar';

/** Los permisos que debe tener quien autoriza: de cada grupo, al menos uno. */
export function permisosParaAutorizar(porBancos: ExigenciaDeBancos | null, porCobroDirecto: boolean): string[][] {
  const grupos: string[][] = [];
  if (porBancos) grupos.push(porBancos.soloAprobador ? [APROBAR] : [DEVOLVER, APROBAR]);
  if (porCobroDirecto) grupos.push([DEVOLVER]);
  return grupos;
}
