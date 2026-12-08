import { fijar } from './cuentas-por-cobrar-funciones.js';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import {
  hashDeAnulacionDeArqueo,
  hashDeMovimiento,
} from '../../modulos/cuentas-por-cobrar/aplicacion/casos-uso/movimientos/hash-de-operaciones-de-caja.js';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';

const P = 'cuentas-por-cobrar';
export const CAJAS = '/api/cuentas-por-cobrar/cajas';
export const TURNOS = '/api/cuentas-por-cobrar/turnos';
export const ARQUEOS = '/api/cuentas-por-cobrar/arqueos';
export const MOVIMIENTOS = '/api/cuentas-por-cobrar/movimientos';
export const AUTORIZACIONES = '/api/cuentas-por-cobrar/autorizaciones';

const permisos = (recurso: string, ...acciones: string[]) => acciones.map((accion) => `${P}.${recurso}.${accion}`);

const DE_CAJERO = [
  ...permisos('cajas', 'ver', 'crear'),
  ...permisos('turnos', 'ver', 'abrir', 'cerrar'),
  ...permisos('arqueos', 'ver', 'crear'),
  ...permisos('movimientos', 'ver', 'ingresar', 'gastar', 'retirar', 'depositar', 'trasladar', 'comprar'),
];

const DE_ENCARGADO = [
  ...permisos('cajas', 'ver', 'ver-todas'),
  ...permisos('turnos', 'ver', 'reabrir'),
  ...permisos('arqueos', 'ver', 'ver-esperado', 'anular'),
  ...permisos('movimientos', 'ver', 'confirmar', 'anular', 'gastar', 'retirar'),
];

export interface EscenarioDeCaja {
  entorno: EntornoApi;
  cuenta: CuentaDePrueba;
  ana: ClienteApi;
  beto: ClienteApi;
  encargado: ClienteApi;
  usuarioDelEncargado: string;
  idDeAna: string;
  efectivo: string;
  cheque: string;
  tarjeta: string;
  conceptoDeIngreso: string;
  conceptoDeGasto: string;
}

const sesion = async (cliente: ClienteApi) =>
  (await cliente.get('/api/sesion')).cuerpo.usuario as { id: string; usuario: string };

async function insertar(sql: string, parametros: unknown[]): Promise<string> {
  return (await comoPropietario<{ id: string }>(sql, parametros))[0]!.id;
}

async function sembrarCatalogos(empresaId: string) {
  const medio = (nombre: string, clave: string | null, esEfectivo: boolean) =>
    insertar(
      `insert into cuentas_por_cobrar.medios_de_pago (empresa_id, nombre, clave_de_sistema, es_efectivo)
       values ($1, $2, $3, $4) returning id`,
      [empresaId, nombre, clave, esEfectivo],
    );
  const concepto = (nombre: string, tipo: string) =>
    insertar(
      `insert into cuentas_por_cobrar.conceptos_de_caja (empresa_id, nombre, tipo) values ($1, $2, $3) returning id`,
      [empresaId, nombre, tipo],
    );
  return {
    efectivo: await medio('Efectivo', 'efectivo', true),
    cheque: await medio('Cheque', 'cheque', false),
    tarjeta: await medio('Tarjeta', 'tarjeta', false),
    conceptoDeIngreso: await concepto('Aporte', 'ingreso'),
    conceptoDeGasto: await concepto('Compras menores', 'gasto'),
  };
}

/** Una cuenta con tres personas (dos cajeras y un encargado), los medios de pago y los conceptos de la caja. */
export async function armarEscenarioDeCaja(entorno: EntornoApi, nombre: string, usuario: string) {
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos: ['terceros', 'cuentas-por-cobrar'] });
  // La caja viene encendida «de antes» (como dueño de la base): por la API se enciende solo con Bancos.
  await fijar(cuenta.empresaId, 'caja = true');
  const nuevo = (nombres: string, lista: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Caja', permisos: lista });
  const [ana, beto, encargado] = [
    await nuevo('Ana', DE_CAJERO),
    await nuevo('Beto', DE_CAJERO),
    await nuevo('Encargado', DE_ENCARGADO),
  ];
  const escenario: EscenarioDeCaja = {
    entorno,
    cuenta,
    ana,
    beto,
    encargado,
    usuarioDelEncargado: (await sesion(encargado)).usuario,
    idDeAna: (await sesion(ana)).id,
    ...(await sembrarCatalogos(cuenta.empresaId)),
  };
  return escenario;
}

/** Crea la caja y abre su turno con el fondo; devuelve los dos ids. */
export async function cajaConTurno(
  cliente: ClienteApi,
  nombre: string,
  fondo = '100.00',
): Promise<{ cajaId: string; turnoId: string }> {
  const caja = await cliente.post(CAJAS, { nombre, localidadId: null, bodegaId: null, activa: true });
  expect(caja.estado).toBe(201);
  const turno = await cliente.post(TURNOS, { cajaId: caja.cuerpo.id, fondoInicial: fondo });
  expect(turno.estado).toBe(201);
  return { cajaId: caja.cuerpo.id, turnoId: turno.cuerpo.id };
}

/** Pide la autorización del encargado para una acción de caja con el hash de su operación. */
export async function autorizar(
  e: EscenarioDeCaja,
  datos: {
    solicitante: ClienteApi;
    cajaId: string;
    accion: string;
    hash: string;
    monto: string | null;
    /** Quien autoriza; por omisión, el encargado. */
    autorizador?: string;
  },
): Promise<string> {
  const respuesta = await datos.solicitante.post(AUTORIZACIONES, {
    cajaId: datos.cajaId,
    accion: datos.accion,
    usuario: datos.autorizador ?? e.usuarioDelEncargado,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: datos.monto,
    hashDeOperacion: datos.hash,
  });
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo.autorizacionId;
}

/** La autorización de un retiro de `centavos` en ese turno. */
export function autorizarRetiro(
  e: EscenarioDeCaja,
  datos: { solicitante: ClienteApi; cajaId: string; turnoId: string; centavos: number },
): Promise<string> {
  const { cajaId, turnoId, centavos } = datos;
  const hash = hashDeMovimiento({ accion: 'retiro', cajaId, turnoId, medioId: e.efectivo, montoEnCentavos: centavos });
  return autorizar(e, { ...datos, accion: 'retiro', hash, monto: (centavos / 100).toFixed(2) });
}

/** La autorización del encargado para anular un arqueo. */
export function autorizarAnulacionDeArqueo(
  e: EscenarioDeCaja,
  datos: { solicitante: ClienteApi; cajaId: string; arqueoId: string; autorizador?: string },
): Promise<string> {
  const hash = hashDeAnulacionDeArqueo(datos.cajaId, datos.arqueoId);
  return autorizar(e, { ...datos, accion: 'anular_arqueo', hash, monto: null });
}

/** Un ingreso de efectivo en el turno. */
export function ingresar(
  e: EscenarioDeCaja,
  cliente: ClienteApi,
  { turnoId, monto = '50.00' }: { turnoId: string; monto?: string },
) {
  return cliente.post(MOVIMIENTOS, {
    turnoId,
    tipo: 'ingreso',
    medioId: e.efectivo,
    monto,
    conceptoId: e.conceptoDeIngreso,
    claveDeIdempotencia: randomUUID(),
  });
}
