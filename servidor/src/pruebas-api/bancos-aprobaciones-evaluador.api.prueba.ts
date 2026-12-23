/**
 * AB-2: el evaluador de aprobaciones con la base real: variables, niveles, acumulado del mismo beneficiario por día o
 * por semana ISO (nombres con acentos y mayúsculas), y qué pide aprobación y qué no.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCheques;
let siguiente = 1;

beforeAll(async () => {
  e = await EscenarioDeCheques.preparar(entorno, 'abevalua');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const sobregiro = await entorno.soporte.put('/api/configuracion/bancos.cuentas.permitir_sobregiro', {
    nivel: 'empresa',
    valor: true,
    motivo: 'Prueba',
  });
  expect(sobregiro.estado).toBe(204);
});

beforeEach(async () => {
  await fijarAprobaciones(entorno, e.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

const datos = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-02-03',
  monto: '100.00',
  beneficiario: 'Juan Pérez',
  noNegociable: true,
  conceptoId: e.conceptoId,
  referencia: null,
  observaciones: null,
  ...cambios,
});

/** Intenta emitir el siguiente cheque libre; devuelve la respuesta. */
async function emitir(cambios: Record<string, unknown> = {}) {
  const chequeId = await e.chequeDe(siguiente);
  const respuesta = await e.propietario.post(`/api/bancos/cheques/${chequeId}/emitir`, datos(cambios));
  if (respuesta.estado === 200) siguiente += 1;
  return respuesta;
}

describe('qué cheques piden aprobación', () => {
  it('con las variables de fábrica ningún cheque la pide', async () => {
    await fijarAprobaciones(entorno, e.cuenta.empresaId, SIN_APROBACIONES);

    expect((await emitir({ monto: '900.00', beneficiario: 'Fábrica' })).estado).toBe(200);
  });

  it('un centavo bajo el primer nivel se emite directo', async () => {
    expect((await emitir({ monto: '249.99', beneficiario: 'Umbral' })).estado).toBe(200);
  });

  it('en el umbral exacto responde 409 con el código y lo que el cliente necesita para solicitar', async () => {
    const respuesta = await emitir({ monto: '250.00', beneficiario: 'Exacto' });

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'requiere_aprobacion',
      detalles: { aprobadores: 1, acumulado: '250.00', nivel: 1 },
    });
  });

  it('desde el segundo nivel piden dos personas', async () => {
    const respuesta = await emitir({ monto: '1000.00', beneficiario: 'Dos niveles' });

    expect(respuesta.cuerpo.error.detalles).toMatchObject({ aprobadores: 2, nivel: 2 });
  });

  it('el rechazo no deja nada: el cheque sigue disponible y el saldo no se mueve', async () => {
    const antes = (await e.propietario.get(`/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}`)).cuerpo.saldo;
    const chequeId = await e.chequeDe(siguiente);

    await emitir({ monto: '500.00', beneficiario: 'Sin rastro' });

    const cheque = (await e.propietario.get(`/api/bancos/chequeras/${e.chequeraId}/cheques`)).cuerpo.find(
      (c: { id: string }) => c.id === chequeId,
    );
    expect(cheque.estado).toBe('disponible');
    expect((await e.propietario.get(`/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}`)).cuerpo.saldo).toBe(antes);
  });
});

describe('el acumulado por beneficiario', () => {
  it('partir un pago en tres cheques no esquiva el nivel, aunque el nombre cambie de acentos y mayúsculas', async () => {
    expect((await emitir({ monto: '100.00', beneficiario: 'José Álvarez' })).estado).toBe(200);
    expect((await emitir({ monto: '100.00', beneficiario: 'JOSE ALVAREZ' })).estado).toBe(200);

    const tercero = await emitir({ monto: '100.00', beneficiario: 'jose alvarez' });

    expect(tercero.estado).toBe(409);
    expect(tercero.cuerpo.error.detalles).toMatchObject({ aprobadores: 1, acumulado: '300.00' });
  });

  it('otro beneficiario o otro día no se suma', async () => {
    expect((await emitir({ monto: '200.00', beneficiario: 'Ana Gómez', fecha: '2026-02-03' })).estado).toBe(200);

    expect((await emitir({ monto: '200.00', beneficiario: 'Ana Gómez', fecha: '2026-02-04' })).estado).toBe(200);
    expect((await emitir({ monto: '200.00', beneficiario: 'Ana Gómez Otra', fecha: '2026-02-03' })).estado).toBe(200);
  });

  it('un cheque anulado ya no cuenta', async () => {
    const { chequeId } = await e.emitir(40, { monto: '200.00', beneficiario: 'Luis Anulado', fecha: '2026-02-03' });
    expect((await emitir({ monto: '100.00', beneficiario: 'Luis Anulado' })).estado).toBe(409);

    const anulado = await e.propietario.post(`/api/bancos/cheques/${chequeId}/anular`, { motivo: 'Error de captura' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);

    expect((await emitir({ monto: '100.00', beneficiario: 'Luis Anulado' })).estado).toBe(200);
  });

  it('las solicitudes pendientes también suman', async () => {
    const cuerpo = (monto: string) => ({
      tipo: 'cheque',
      chequeraId: e.chequeraId,
      ...datos({ monto, beneficiario: 'Marta Pendiente' }),
    });
    expect((await e.propietario.post('/api/bancos/solicitudes', cuerpo('300.00'))).estado).toBe(201);

    const respuesta = await emitir({ monto: '50.00', beneficiario: 'MARTA PENDIENTE' });

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error.detalles).toMatchObject({ acumulado: '350.00' });
  });

  it('por semana ISO suma de lunes a domingo, y la semana siguiente empieza de cero', async () => {
    await fijarAprobaciones(entorno, e.cuenta.empresaId, { acumular_por: 'semana' });
    expect((await emitir({ monto: '200.00', beneficiario: 'Rosa Semanal', fecha: '2026-02-02' })).estado).toBe(200);

    const mismaSemana = await emitir({ monto: '100.00', beneficiario: 'Rosa Semanal', fecha: '2026-02-08' });
    const siguienteSemana = await emitir({ monto: '100.00', beneficiario: 'Rosa Semanal', fecha: '2026-02-09' });

    expect(mismaSemana.estado).toBe(409);
    expect(siguienteSemana.estado).toBe(200);
  });

  it('sin acumular cada cheque se mira solo', async () => {
    await fijarAprobaciones(entorno, e.cuenta.empresaId, { acumular_por: 'no' });
    expect((await emitir({ monto: '200.00', beneficiario: 'Pablo Suelto' })).estado).toBe(200);

    expect((await emitir({ monto: '200.00', beneficiario: 'Pablo Suelto' })).estado).toBe(200);
  });
});
