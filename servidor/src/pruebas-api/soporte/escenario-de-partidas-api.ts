import { expect } from 'vitest';
import { empresaConInicio } from './apertura-por-api.js';
import type { EntornoApi } from './entorno-api.js';
import type { CuentaDePrueba } from './escenarios.js';

export const RUTA_DE_PARTIDAS = '/api/contabilidad/partidas';
export const MODULOS_DE_PARTIDAS = ['terceros', 'contabilidad'];

export interface EmpresaConCuentas {
  cuenta: CuentaDePrueba;
  caja: string;
  banco: string;
}

const detalle = (codigo: string, nombre: string) => ({
  codigo,
  nombre,
  esDeDetalle: true,
  naturaleza: 'deudora',
  tipo: 'balance',
  rubro: 'efectivo',
  claseDeFlujo: 'efectivo',
});

/** Una empresa con la contabilidad iniciada el 1 de enero de 2026 y dos cuentas de detalle (Caja y Bancos). */
export async function empresaConCuentas(entorno: EntornoApi, usuario: string): Promise<EmpresaConCuentas> {
  const cuenta = await empresaConInicio(entorno, { nombre: usuario, usuario, modulos: MODULOS_DE_PARTIDAS });
  const iniciada = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(iniciada.estado).toBe(200);
  const raiz = await cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '1',
    nombre: 'Activo',
    esDeDetalle: false,
    naturaleza: 'deudora',
    tipo: 'balance',
  });
  expect(raiz.estado).toBe(201);
  const caja = await cuenta.propietario.post('/api/contabilidad/cuentas', detalle('1.1', 'Caja'));
  const banco = await cuenta.propietario.post('/api/contabilidad/cuentas', detalle('1.2', 'Bancos'));
  expect([caja.estado, banco.estado]).toEqual([201, 201]);
  return { cuenta, caja: caja.cuerpo.id, banco: banco.cuerpo.id };
}

/** Una partida cuadrada de Q100.00 del banco a la caja; `cambios` ajusta lo que la prueba necesite. */
export const cuerpoDePartida = (empresa: EmpresaConCuentas, cambios: Record<string, unknown> = {}) => ({
  tipo: 'diario',
  fecha: '2026-02-10',
  glosa: 'Depósito de la caja al banco',
  lineas: [
    { cuentaId: empresa.banco, debe: '100.00', haber: '0' },
    { cuentaId: empresa.caja, debe: '0', haber: '100.00' },
  ],
  ...cambios,
});
