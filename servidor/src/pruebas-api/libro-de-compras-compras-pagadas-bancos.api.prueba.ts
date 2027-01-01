/** LC-DP con Bancos: el pago por banco enlaza su movimiento, que queda protegido mientras pague la factura. */
import { beforeAll, describe, expect, it } from 'vitest';
import { conCandado, esperarBloqueadas } from './soporte/carrera-del-alta.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, prepararEscenario, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeDocumentos;
let cuentaBancariaId: string;
let conceptoId: string;

beforeAll(async () => {
  e = await prepararEscenario(entorno, 'pagadasbanco', ['terceros', 'libro-de-compras', 'bancos']);
  cuentaBancariaId = await crearCuentaBancaria(e.cuenta.propietario, 'Principal', '5000.00');
  conceptoId = await conceptoGeneral(e.cuenta.propietario);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
});

async function debito(monto: string): Promise<string> {
  const { estado, cuerpo } = await e.cuenta.propietario.post('/api/bancos/notas', {
    ...{ cuentaBancariaId, tipo: 'debito', fecha: '2026-12-15', monto, conceptoId },
    ...{ referencia: null, beneficiario: null, observaciones: null },
  });
  expect(estado, JSON.stringify(cuerpo)).toBe(201);
  return cuerpo.id as string;
}

const pagarCon = (movimientoBancarioId: string | null) =>
  e.cuenta.propietario.post(
    RUTA_DOCUMENTOS,
    documentoDePrueba(e, {
      destino: 'libro-de-compras',
      fechaEmision: '2026-12-10',
      pago: { situacion: 'pagada', forma: 'banco', movimientoBancarioId },
    }),
  );

describe('pagar por banco con Bancos activo', () => {
  it('ofrece los débitos con lo que les queda y quita el que ya se usó', async () => {
    const movimientoId = await debito('1500.00');
    const disponibles = async () =>
      (await e.cuenta.propietario.get('/api/libro-de-compras/opciones-de-pago')).cuerpo.movimientos;

    expect(await disponibles()).toContainEqual(
      expect.objectContaining({ id: movimientoId, disponible: '1500.00', cuenta: 'Principal' }),
    );
    expect((await pagarCon(movimientoId)).estado).toBe(201);
    expect(await disponibles()).toContainEqual(expect.objectContaining({ id: movimientoId, disponible: '380.00' }));
    const creditos = await e.cuenta.propietario.get('/api/libro-de-compras/opciones-de-pago?sentido=devolucion');
    expect(creditos.cuerpo.movimientos).not.toContainEqual(expect.objectContaining({ id: movimientoId }));
  });

  it('exige el movimiento y que alcance', async () => {
    expect((await pagarCon(null)).cuerpo.error.codigo).toBe('falta_el_movimiento_del_banco');
    const corto = await debito('100.00');

    expect((await pagarCon(corto)).cuerpo.error.codigo).toBe('movimiento_no_sirve_para_el_pago');
  });

  it('toma su fecha, no se usa dos veces y no se anula mientras pague la factura', async () => {
    const movimientoId = await debito('1120.00');
    const registrada = await pagarCon(movimientoId);
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    const id = registrada.cuerpo.documento.id as string;

    const { cuerpo } = await e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}/${id}/pagos`);
    expect(cuerpo.pagos).toMatchObject([{ fecha: '2026-12-15', movimientoBancarioId: movimientoId }]);
    expect((await pagarCon(movimientoId)).cuerpo.error.codigo).toBe('movimiento_no_sirve_para_el_pago');

    const anulado = await e.cuenta.propietario.post(`/api/bancos/notas/${movimientoId}/anular`, { motivo: 'Intento' });
    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('movimiento_paga_una_factura');
  });
});

const pendiente = async () => {
  const documento = documentoDePrueba(e, { destino: 'libro-de-compras', pago: { situacion: 'pendiente' } });
  const { estado, cuerpo } = await e.cuenta.propietario.post(RUTA_DOCUMENTOS, documento);
  expect(estado, JSON.stringify(cuerpo)).toBe(201);
  return cuerpo.documento.id as string;
};

const pagar = (documentoId: string, datos: Record<string, unknown>) =>
  e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/pagos`, datos);

/** Las dos peticiones llegan con la fila detenida y avanzan juntas al soltarla. */
const aLaVez = (fila: string, peticiones: Array<() => ReturnType<typeof pagar>>) =>
  conCandado(`select 1 from ${fila} for update`, async (soltar) => {
    const enCurso = peticiones.map((peticion) => peticion());
    await esperarBloqueadas(peticiones.length);
    await soltar();
    return Promise.all(enCurso);
  });

describe('dos pagos que entran a la vez', () => {
  it('un mismo cheque no paga dos facturas por más de su monto', async () => {
    const [una, otra] = [await pendiente(), await pendiente()];
    const movimientoBancarioId = await debito('1120.00');
    const datos = { forma: 'banco', fecha: null, movimientoBancarioId };

    const respuestas = await aLaVez(`bancos.movimientos where id = '${movimientoBancarioId}'`, [
      () => pagar(una, datos),
      () => pagar(otra, datos),
    ]);

    const codigos = respuestas.map(({ cuerpo }) => cuerpo.error?.codigo ?? 'pagada').sort();
    expect(codigos).toEqual(['movimiento_no_sirve_para_el_pago', 'pagada']);
  });

  it('una misma factura no se paga dos veces', async () => {
    const id = await pendiente();
    const datos = { forma: 'por_aclarar' };

    const respuestas = await aLaVez(`libro_de_compras.documentos where id = '${id}'`, [
      () => pagar(id, datos),
      () => pagar(id, datos),
    ]);

    const codigos = respuestas.map(({ cuerpo }) => cuerpo.error?.codigo ?? 'pagada').sort();
    expect(codigos).toEqual(['no_hay_nada_que_pagar', 'pagada']);
  });
});
