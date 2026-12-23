import { expect } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './aprobaciones-de-bancos.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { EscenarioDeCheques } from './escenario-de-impresion-de-cheques.js';
import { crearCuentaBancaria } from './escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './escenarios.js';

export const RUTA = '/api/bancos/solicitudes';

/** Hoy en Guatemala, que es la fecha con que se registra lo que se aprueba (A-5). */
export const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });

/** Una cuenta con Bancos, su destino para transferencias y las tres aprobaciones encendidas con los niveles de prueba. */
export interface EscenarioDeResolucion {
  e: EscenarioDeCheques;
  destinoId: string;
  /** Con `solicitudes.ver` y `.aprobar` (y nada más). */
  aprobador: ClienteApi;
  otroAprobador: ClienteApi;
}

export async function prepararResolucion(entorno: EntornoApi, usuario: string): Promise<EscenarioDeResolucion> {
  const e = await EscenarioDeCheques.preparar(entorno, usuario);
  const destinoId = await crearCuentaBancaria(e.propietario, `Destino ${usuario}`);
  await fijarAprobaciones(entorno, e.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    notas_de_debito: true,
    transferencias: true,
    niveles: NIVELES_DE_PRUEBA,
  });
  await permitirSobregiro(entorno, e.cuenta.empresaId, true);
  const permisos = ['bancos.solicitudes.ver', 'bancos.solicitudes.aprobar'];
  const aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Primer',
    apellidos: `Aprobador ${usuario}`,
    permisos,
  });
  const otroAprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Segundo',
    apellidos: `Aprobador ${usuario}`,
    permisos,
  });
  return { e, destinoId, aprobador, otroAprobador };
}

/**
 * Apaga o enciende el sobregiro de la empresa (soporte lo cambia con la empresa activa). Las pruebas lo encienden para
 * no gastar el saldo de la cuenta y lo apagan solo donde quieren ver que el registro falla por falta de fondos.
 */
export async function permitirSobregiro(entorno: EntornoApi, empresaId: string, permitir: boolean): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const respuesta = await entorno.soporte.put('/api/configuracion/bancos.cuentas.permitir_sobregiro', {
    nivel: 'empresa',
    valor: permitir,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

export const idDe = async (cliente: ClienteApi): Promise<string> =>
  (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

const comunes = { fecha: '2026-02-03', referencia: null, observaciones: null };

/** Cuerpos de solicitar; cada prueba cambia solo lo que quiere probar. */
export const cuerpos = (s: EscenarioDeResolucion) => ({
  cheque: (cambios: Record<string, unknown> = {}) => ({
    ...comunes,
    tipo: 'cheque',
    chequeraId: s.e.chequeraId,
    monto: '300.00',
    beneficiario: 'Juan Pérez',
    conceptoId: s.e.conceptoId,
    ...cambios,
  }),
  nota: (cambios: Record<string, unknown> = {}) => ({
    ...comunes,
    tipo: 'nota_de_debito',
    cuentaBancariaId: s.e.cuentaBancariaId,
    monto: '300.00',
    beneficiario: 'Banca electrónica',
    conceptoId: s.e.conceptoId,
    ...cambios,
  }),
  transferencia: (cambios: Record<string, unknown> = {}) => ({
    ...comunes,
    tipo: 'transferencia',
    cuentaOrigenId: s.e.cuentaBancariaId,
    cuentaDestinoId: s.destinoId,
    monto: '300.00',
    ...cambios,
  }),
});

/** Solicita (con el propietario) y devuelve el id; la prueba falla si no se creó. */
export async function solicitar(s: EscenarioDeResolucion, cuerpo: Record<string, unknown>): Promise<string> {
  const creada = await s.e.propietario.post(RUTA, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}
