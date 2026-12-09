import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { MontosSinPermiso } from '../dominio/errores-de-puesto.js';
import type {
  CondicionDto,
  CuentaDto,
  SolicitudDeCondicion,
  TrabajadorDto,
  VistaDelTrabajador,
} from './dto/trabajador.dto.js';

/** Deja solo los últimos 4 caracteres del número de cuenta (`••••1234`). */
export function enmascararCuenta(numero: string): string {
  return `••••${numero.slice(-4)}`;
}

/**
 * El único lugar donde se decide qué dato de pago ve cada quien (S6, S13): sin `trabajadores.cuenta-bancaria` el número de
 * cuenta sale enmascarado. Lo usan las listas, la ficha, la exportación, las respuestas y la auditoría.
 */
export function proyectarTrabajador<T extends TrabajadorDto>(
  trabajador: T,
  vista: Pick<VistaDelTrabajador, 'verCuenta'>,
): T {
  if (vista.verCuenta || trabajador.cuenta === null) return trabajador;
  const cuenta: CuentaDto = {
    ...trabajador.cuenta,
    numeroDeCuenta: enmascararCuenta(trabajador.cuenta.numeroDeCuenta),
  };
  return { ...trabajador, cuenta };
}

/**
 * Sin `planilla.montos.ver`, el salario, su unidad y el valor y la cantidad de cada concepto salen en `null`
 * (el proyector único de montos de las condiciones, S6).
 */
export function proyectarMontosDeCondicion<T extends CondicionDto>(
  condicion: T,
  vista: Pick<VistaDelTrabajador, 'verMontos'>,
): T {
  if (vista.verMontos) return condicion;
  return {
    ...condicion,
    salarioBase: null,
    unidadDelSalario: null,
    conceptos: condicion.conceptos.map((concepto) => ({ ...concepto, valor: null, cantidad: null })),
  };
}

/** ¿La solicitud trae salario, unidad, valores o cantidades? */
function traeMontos(solicitud: SolicitudDeCondicion): boolean {
  const { salarioBase = null, unidadDelSalario = null } = solicitud.ajustes ?? {};
  const conceptosConMontos = (solicitud.conceptos ?? []).some(
    ({ valor, cantidad }) => valor !== null || cantidad !== null,
  );
  return salarioBase !== null || unidadDelSalario !== null || conceptosConMontos;
}

/**
 * Quien no ve montos tampoco los escribe: si llegan, se rechazan en vez de ignorarlos.
 * @throws MontosSinPermiso si hay salario, unidad, valores o cantidades.
 */
export function exigirCondicionSinMontos(
  solicitud: SolicitudDeCondicion,
  vista: Pick<VistaDelTrabajador, 'verMontos'>,
): void {
  if (!vista.verMontos && traeMontos(solicitud)) throw new MontosSinPermiso();
}

/**
 * Quien no tiene `trabajadores.cuenta-bancaria` no registra ni cambia la cuenta: el campo `cuenta` debe venir ausente.
 * @throws AccesoDenegado si pide registrar, cambiar o quitar la cuenta.
 */
export function exigirCuentaAusente(cuenta: unknown, vista: Pick<VistaDelTrabajador, 'verCuenta'>): void {
  if (!vista.verCuenta && cuenta !== undefined) {
    throw new AccesoDenegado('Para registrar o cambiar la cuenta bancaria necesita el permiso correspondiente.');
  }
}
