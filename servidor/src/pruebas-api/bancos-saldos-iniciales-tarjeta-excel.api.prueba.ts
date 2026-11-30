/**
 * TC-4: el Excel de partidas de apertura en una tarjeta de crédito: el error del emisor se escribe como saldo por pagar
 * («aumenta» / «reduce») y no con el signo de una cuenta de banco.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  empresaConInicio,
  fichaDe,
  filasDeExcel,
  guardarSaldo,
  importarExcel,
  libroConFilas,
  partidasDe,
  RUTA_DE_APERTURA,
} from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { crearTarjeta } from './soporte/escenarios-de-tarjetas.js';
import { type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const RUTA_PARTIDAS = `${RUTA_DE_APERTURA}/partidas`;
let cuenta: CuentaDePrueba;
let bancoId = '';
const usuario = () => cuenta.propietario;

const fila = (nombre: string, clase: string, monto: number) => ({
  Cuenta: nombre,
  Clase: clase,
  Fecha: '20/12/2025',
  Monto: monto,
  Referencia: 'Cobro duplicado',
});

async function tarjetaConSaldo(saldo: string): Promise<{ id: string; nombre: string }> {
  const id = await crearTarjeta(usuario(), bancoId);
  await guardarSaldo(usuario(), id, saldo);
  const nombre = (await usuario().get(`/api/bancos/cuentas-bancarias/${id}`)).cuerpo.nombre as string;
  return { id, nombre };
}

const importar = async (filas: Array<Record<string, unknown>>) =>
  (
    await importarExcel(usuario(), RUTA_PARTIDAS, {
      contenido: await libroConFilas(usuario(), RUTA_PARTIDAS, filas),
      ensayo: false,
    })
  ).cuerpo;

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, { nombre: 'Excel de tarjeta', usuario: 'propietarioexceltarjeta' });
  const monetariaId = await crearCuentaSinSaldo(usuario());
  bancoId = (await usuario().get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
});

describe('Excel de partidas en una tarjeta', () => {
  it('«aumenta» sube el saldo por pagar y «reduce» lo baja', async () => {
    const { id, nombre } = await tarjetaConSaldo('1000.00');

    const resultado = await importar([
      fila(nombre, 'Error del emisor que aumenta el saldo por pagar', 50),
      fila(nombre, 'Error del emisor que reduce el saldo por pagar', 20),
    ]);

    const ficha = await fichaDe(usuario(), id);
    expect(resultado).toMatchObject({ guardado: true, filas: 2 });
    expect(ficha).toMatchObject({ totalErroresDelBanco: '30.00', saldoEnLibrosAlCorte: '1030.00' });
    const exportado = await filasDeExcel((await usuario().get(`${RUTA_PARTIDAS}/exportar`)).cuerpo as Buffer);
    const clases = exportado.flat().filter((celda) => String(celda).startsWith('Error del'));
    expect(clases.sort()).toEqual([
      'Error del emisor que aumenta el saldo por pagar',
      'Error del emisor que reduce el saldo por pagar',
    ]);
    expect(
      partidasDe(ficha, 'error_del_banco')
        .map((p: { tipo: string }) => p.tipo)
        .sort(),
    ).toEqual(['credito', 'debito']);
  });

  it('las clases del banco no valen en una tarjeta y las del emisor no valen en una cuenta de banco', async () => {
    const tarjeta = await tarjetaConSaldo('1000.00');
    const bancoCuentaId = await crearCuentaSinSaldo(usuario());
    await guardarSaldo(usuario(), bancoCuentaId, '1000.00');
    const nombreBanco = (await usuario().get(`/api/bancos/cuentas-bancarias/${bancoCuentaId}`)).cuerpo.nombre as string;

    const enTarjeta = await importar([fila(tarjeta.nombre, 'Error del banco que resta', 50)]);
    const enBanco = await importar([fila(nombreBanco, 'Error del emisor que aumenta el saldo por pagar', 50)]);

    expect(enTarjeta.guardado).toBe(false);
    expect(enTarjeta.errores[0].mensaje).toContain('Error del emisor');
    expect(enBanco.guardado).toBe(false);
    expect(enBanco.errores[0].mensaje).toContain('solo de tarjetas');
    expect((await fichaDe(usuario(), tarjeta.id)).partidas).toHaveLength(1);
  });
});
