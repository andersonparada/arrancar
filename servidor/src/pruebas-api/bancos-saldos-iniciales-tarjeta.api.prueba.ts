/**
 * TC-4: el saldo inicial de una tarjeta de crédito (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.4):
 * partes admitidas y rechazadas, cuadre como saldo por pagar, cuotas por facturar, la cifra `total_tarjetas` del cierre y
 * la primera conciliación por corte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  agregarPartida,
  empresaConInicio,
  fichaDe,
  guardarSaldo,
  partida,
  RUTA_DE_APERTURA,
} from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { type CuentaDePrueba } from './soporte/escenarios.js';
import { crearTarjeta, iniciarConciliacionDelCorte, registrarCorte } from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let bancoId = '';
const usuario = () => cuenta.propietario;

/** Una tarjeta nueva con su saldo del emisor al corte de la carga (31/12/2025) y sus partidas. */
async function tarjetaConSaldo(saldo: string, partidas: Array<Record<string, unknown>> = []): Promise<string> {
  const tarjetaId = await crearTarjeta(usuario(), bancoId);
  expect((await guardarSaldo(usuario(), tarjetaId, saldo)).estado).toBe(200);
  for (const carga of partidas) expect((await agregarPartida(usuario(), tarjetaId, carga)).estado).toBe(201);
  return tarjetaId;
}

const compraEnCuotas = (cuotas: number | null, monto = '300.00') => partida('compra_en_cuotas', { monto, cuotas });

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, { nombre: 'Apertura de tarjeta', usuario: 'propietarioaperturatarjeta' });
  const monetariaId = await crearCuentaSinSaldo(usuario());
  bancoId = (await usuario().get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
});

describe('el cuadre del saldo inicial de una tarjeta', () => {
  it('saldo por pagar = emisor + consumos + cuotas por facturar − pagos en tránsito ± errores', async () => {
    const tarjetaId = await tarjetaConSaldo('1000.00', [
      partida('debito_en_transito', { monto: '200.00' }),
      compraEnCuotas(3),
      partida('deposito_en_transito', { monto: '50.00' }),
      partida('error_del_banco', { monto: '10.00', sentido: 'debito' }),
    ]);

    const ficha = await guardarSaldo(usuario(), tarjetaId, {
      saldoSegunEstadoDeCuenta: '1000.00',
      saldoSegunLibrosAnteriores: '1460.00',
    });

    expect(ficha.cuerpo.saldoInicial).toMatchObject({
      esTarjeta: true,
      saldoSegunEstadoDeCuenta: '1000.00',
      totalDebitosEnTransito: '200.00',
      totalComprasEnCuotas: '300.00',
      totalDepositosEnTransito: '50.00',
      totalErroresDelBanco: '10.00',
      saldoEnLibrosAlCorte: '1460.00',
      diferencia: '0.00',
      cuadra: true,
    });
    expect(ficha.cuerpo.avisos).toEqual([]);
  });

  it('el saldo del emisor entra como débito si se debe y como crédito si hay saldo a favor', async () => {
    const debe = await fichaDe(usuario(), await tarjetaConSaldo('500.00'));
    const aFavor = await fichaDe(usuario(), await tarjetaConSaldo('-80.00'));

    expect(debe.partidas[0]).toMatchObject({ parte: 'saldo_del_banco', tipo: 'debito', monto: '500.00' });
    expect(aFavor.partidas[0]).toMatchObject({ parte: 'saldo_del_banco', tipo: 'credito', monto: '80.00' });
    expect(aFavor).toMatchObject({ saldoSegunEstadoDeCuenta: '-80.00', saldoEnLibrosAlCorte: '-80.00' });
  });

  it('corregir el saldo del emisor lo cambia con el mismo signo del emisor', async () => {
    const tarjetaId = await tarjetaConSaldo('500.00');

    await guardarSaldo(usuario(), tarjetaId, '700.00');
    const ficha = await fichaDe(usuario(), tarjetaId);

    expect(ficha.partidas).toHaveLength(1);
    expect(ficha.partidas[0]).toMatchObject({ tipo: 'debito', monto: '700.00' });
    expect(ficha.saldoEnLibrosAlCorte).toBe('700.00');
  });
});

describe('las partes de una tarjeta', () => {
  it('rechaza cheques en circulación y posfechados', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');

    const circulacion = await agregarPartida(usuario(), tarjetaId, partida('cheque_en_circulacion'));
    const posfechado = await agregarPartida(usuario(), tarjetaId, partida('cheque_posfechado'));

    expect(circulacion.estado).toBe(422);
    expect(circulacion.cuerpo.error.codigo).toBe('parte_no_admitida_en_tarjeta');
    expect(posfechado.cuerpo.error.codigo).toBe('parte_no_admitida_en_tarjeta');
    expect((await fichaDe(usuario(), tarjetaId)).partidas).toHaveLength(1);
  });

  it('la compra en cuotas es solo de tarjetas', async () => {
    const monetariaId = await crearCuentaSinSaldo(usuario());
    await guardarSaldo(usuario(), monetariaId, '100.00');

    const respuesta = await agregarPartida(usuario(), monetariaId, compraEnCuotas(3));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('compra_en_cuotas_solo_en_tarjeta');
  });

  it('la compra en cuotas pide cuántas cuotas faltan, de 1 a 60', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');

    const sinCuotas = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(null));
    const demasiadas = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(61));
    const una = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(1, '75.00'));

    expect(sinCuotas.cuerpo.error.codigo).toBe('cuotas_invalidas');
    expect(demasiadas.estado).toBe(400);
    expect(una.estado).toBe(201);
    expect(una.cuerpo.partida).toMatchObject({ parte: 'compra_en_cuotas', tipo: 'debito', cuotas: 1 });
  });

  it('la fecha de la compra en cuotas no puede ser posterior al corte', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');

    const respuesta = await agregarPartida(usuario(), tarjetaId, { ...compraEnCuotas(3), fecha: '2026-01-05' });

    expect(respuesta.cuerpo.error.codigo).toBe('partida_despues_del_corte');
  });
});

describe('las cuotas de una compra del saldo inicial', () => {
  it('se reparten al agregar, se rehacen al corregir y se borran con la partida', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');
    const agregada = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(3, '1000.00'));
    const movimientoId = agregada.cuerpo.partida.movimientoId as string;
    const cuotasDe = () =>
      comoPropietario<{ numero: number; monto: string }>(
        'select numero, monto::text from bancos.cuotas_de_tarjeta where movimiento_id = $1 order by numero',
        [movimientoId],
      );

    const repartidas = await cuotasDe();
    const corregida = await usuario().put(`${RUTA_DE_APERTURA}/${tarjetaId}/partidas/${movimientoId}`, {
      ...compraEnCuotas(4, '400.00'),
      parte: undefined,
      fecha: '2025-12-20',
    });
    const rehechas = await cuotasDe();
    const baja = await usuario().delete(`${RUTA_DE_APERTURA}/${tarjetaId}/partidas/${movimientoId}`, {
      motivo: 'Duplicada',
    });

    expect(repartidas.map((c) => c.monto)).toEqual(['333.33', '333.33', '333.34']);
    expect(corregida.cuerpo.partida).toMatchObject({ cuotas: 4, monto: '400.00' });
    expect(rehechas.map((c) => c.monto)).toEqual(['100.00', '100.00', '100.00', '100.00']);
    expect(baja.estado).toBe(204);
    expect(await cuotasDe()).toEqual([]);
  });
});

describe('la revisión del cierre de la carga inicial', () => {
  it('trae total_tarjetas aparte de Bancos y Sobregiros, y una tarjeta con saldo por pagar no da sobregiro', async () => {
    const aparte = await empresaConInicio(entorno, {
      nombre: 'Cierre con tarjeta',
      usuario: 'propietariocierretarjeta',
    });
    const monetariaId = await crearCuentaSinSaldo(aparte.propietario);
    const banco = (await aparte.propietario.get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
    await guardarSaldo(aparte.propietario, monetariaId, '400.00');
    const tarjetaId = await crearTarjeta(aparte.propietario, banco);
    await guardarSaldo(aparte.propietario, tarjetaId, { saldoSegunEstadoDeCuenta: '900.00' });
    await agregarPartida(aparte.propietario, tarjetaId, compraEnCuotas(3, '100.00'));

    const { cuerpo } = await aparte.propietario.get(
      `/api/empresas/${aparte.empresaId}/carga-inicial/revision-de-cierre`,
    );
    const bancos = cuerpo.modulos.find((m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Bancos');
    const cifras = Object.fromEntries(
      bancos.cifras
        .filter((c: { registro: unknown }) => c.registro === null)
        .map((c: { clave: string; valor: string }) => [c.clave, c.valor]),
    );
    const lista = (await aparte.propietario.get(RUTA_DE_APERTURA)).cuerpo;

    expect(cifras).toMatchObject({ total_bancos: '400.00', total_sobregiros: '0.00', total_tarjetas: '1000.00' });
    expect(lista).toMatchObject({ totalBancos: '400.00', totalSobregiros: '0.00', totalTarjetas: '1000.00' });
    expect(bancos.hallazgos.map((h: { codigo: string }) => h.codigo)).not.toContain('sobregiro_sin_permiso');
  });

  it('el saldo a favor de una tarjeta sale en su propia cifra y no reduce lo que se debe en otra', async () => {
    const aparte = await empresaConInicio(entorno, { nombre: 'Tarjeta a favor', usuario: 'propietariotarjetafavor' });
    const monetariaId = await crearCuentaSinSaldo(aparte.propietario);
    const banco = (await aparte.propietario.get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
    const debe = await crearTarjeta(aparte.propietario, banco);
    const aFavor = await crearTarjeta(aparte.propietario, banco);
    await guardarSaldo(aparte.propietario, debe, '1456.00');
    await guardarSaldo(aparte.propietario, aFavor, '-80.00');

    const lista = (await aparte.propietario.get(RUTA_DE_APERTURA)).cuerpo;
    const { cuerpo } = await aparte.propietario.get(
      `/api/empresas/${aparte.empresaId}/carga-inicial/revision-de-cierre`,
    );
    const bancos = cuerpo.modulos.find((m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Bancos');
    const cifras = Object.fromEntries(bancos.cifras.map((c: { clave: string; valor: string }) => [c.clave, c.valor]));

    expect(lista).toMatchObject({ totalTarjetas: '1456.00', totalTarjetasAFavor: '80.00' });
    expect(cifras).toMatchObject({ total_tarjetas: '1456.00', total_tarjetas_a_favor: '80.00' });
  });
});

describe('la primera conciliación de una tarjeta con saldo inicial', () => {
  it('es la del primer corte posterior al corte de la carga, con las cuotas por facturar como candidatas', async () => {
    const tarjetaId = await tarjetaConSaldo('1000.00', [
      partida('debito_en_transito', { monto: '200.00' }),
      compraEnCuotas(3),
    ]);
    const anterior = await registrarCorte(usuario(), {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2025-12-14',
      saldoAlCorte: '1000.00',
    });
    const primero = await registrarCorte(usuario(), {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-01-14',
      saldoAlCorte: '1500.00',
    });

    const lista = await usuario().get(`/api/bancos/cuentas-bancarias/${tarjetaId}/conciliaciones`);
    const fueraDeOrden = await iniciarConciliacionDelCorte(usuario(), tarjetaId, anterior.cuerpo.id);
    const iniciada = await iniciarConciliacionDelCorte(usuario(), tarjetaId, primero.cuerpo.id);

    expect(lista.cuerpo.corteSiguiente).toMatchObject({ id: primero.cuerpo.id, fechaDeCorte: '2026-01-14' });
    expect(fueraDeOrden.cuerpo.error.codigo).toBe('corte_fuera_de_orden');
    expect(iniciada.estado).toBe(201);
    expect(iniciada.cuerpo.cuotasCandidatas).toHaveLength(3);
    expect(iniciada.cuerpo.candidatos.map((c: { monto: string }) => c.monto)).toEqual(['200.00']);
  });

  it('con una cuota ya facturada, la compra no se corrige ni se elimina', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');
    const agregada = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(2, '200.00'));
    const ruta = `${RUTA_DE_APERTURA}/${tarjetaId}/partidas/${agregada.cuerpo.partida.movimientoId}`;
    const corte = await registrarCorte(usuario(), {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-01-14',
      saldoAlCorte: '200.00',
    });
    const iniciada = await iniciarConciliacionDelCorte(usuario(), tarjetaId, corte.cuerpo.id);
    const [primera] = iniciada.cuerpo.cuotasCandidatas as Array<{ id: string }>;
    await usuario().put(`/api/bancos/conciliaciones/${iniciada.cuerpo.id}/marcas`, {
      movimientoIds: [],
      cuotaIds: [primera!.id],
    });

    const corregida = await usuario().put(ruta, {
      ...compraEnCuotas(3, '200.00'),
      parte: undefined,
      fecha: '2025-12-20',
    });
    const baja = await usuario().delete(ruta, { motivo: 'Duplicada' });

    expect(corregida.cuerpo.error.codigo).toBe('cuotas_ya_facturadas');
    expect(baja.cuerpo.error.codigo).toBe('cuotas_ya_facturadas');
  });
});
