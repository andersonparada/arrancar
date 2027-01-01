/**
 * LC-DP: «Compras ya pagadas» de punta a punta sin Cuentas por pagar: la variable de la empresa, «¿Ya se pagó?» al
 * registrar, pagar después, devolver, aclarar, corregir, quitar, y las bajas del documento con pagos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDePrueba,
  HOY,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeDocumentos;

const VARIABLE = '/api/configuracion/libro-de-compras.compras_pagadas.activas';
const EFECTIVO = { forma: 'efectivo' };
const PAGADA = { situacion: 'pagada', ...EFECTIVO };

const encender = (valor: boolean) =>
  entorno.soporte.put(VARIABLE, { nivel: 'empresa', valor, motivo: 'Prueba de compras ya pagadas' });

beforeAll(async () => {
  e = await prepararEscenario(entorno, 'pagadas');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
});

const compra = (cambios: Record<string, unknown> = {}) =>
  documentoDePrueba(e, { destino: 'libro-de-compras', pago: PAGADA, ...cambios });

async function registrar(cambios: Record<string, unknown> = {}) {
  const { estado, cuerpo } = await e.cuenta.propietario.post(RUTA_DOCUMENTOS, compra(cambios));
  expect(estado, JSON.stringify(cuerpo)).toBe(201);
  return cuerpo.documento.id as string;
}

const pagosDe = async (documentoId: string) =>
  (await e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}/${documentoId}/pagos`)).cuerpo;

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

async function rechazo(peticion: Promise<{ estado: number; cuerpo: any }>, codigo: string) {
  const { cuerpo } = await peticion;
  expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBe(codigo);
}

const anular = (documentoId: string, extra: Record<string, unknown> = {}) =>
  e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
    ...{ causa: 'error_de_captura', motivo: 'Mal anotada' },
    ...extra,
  });

describe('con la variable apagada de fábrica', () => {
  it('no ofrece ni acepta el destino propio', async () => {
    const { cuerpo } = await e.cuenta.propietario.post(RUTA_DOCUMENTOS, compra());
    expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBeDefined();
  });
});

describe('con «Anotar aquí cómo se pagó cada compra» encendida', () => {
  beforeAll(async () => {
    expect((await encender(true)).estado).toBe(204);
  });

  it('exige contestar si ya se pagó', async () => {
    const documento = compra({ pago: undefined });
    await rechazo(e.cuenta.propietario.post(RUTA_DOCUMENTOS, documento), 'falta_contestar_si_se_pago');
  });

  it('«Todavía no» queda sin pagar y «Ya se pagó» la salda una sola vez', async () => {
    const id = await registrar({ pago: { situacion: 'pendiente' } });
    expect(await pagosDe(id)).toMatchObject({ situacion: 'sin_pagar', saldo: '1120.00', pagos: [] });
    expect((await encender(false)).estado).toBe(422);

    await exito(e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${id}/pagos`, EFECTIVO));

    expect(await pagosDe(id)).toMatchObject({ situacion: 'pagada', saldo: '0.00', pagos: [{ monto: '1120.00' }] });
    await rechazo(e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${id}/pagos`, EFECTIVO), 'no_hay_nada_que_pagar');
    await rechazo(e.cuenta.propietario.delete(`${RUTA_DOCUMENTOS}/${id}`), 'documento_con_pagos');
  });

  it('«No sé todavía» se aclara, se corrige con motivo y se quita', async () => {
    const id = await registrar({ pago: { situacion: 'pagada', forma: 'por_aclarar' } });
    const antes = await pagosDe(id);
    expect(antes.situacion).toBe('por_aclarar');
    const pago = `/api/libro-de-compras/pagos/${antes.pagos[0].id}`;
    await rechazo(e.cuenta.propietario.post(`${pago}/aclarar`, { forma: 'contador' }), 'falta_el_motivo');

    const { pagoId } = await exito(e.cuenta.propietario.post(`${pago}/aclarar`, { forma: 'efectivo' }));
    expect(await pagosDe(id)).toMatchObject({ situacion: 'pagada', pagos: [{ forma: 'efectivo' }] });

    const corregido = await exito(
      e.cuenta.propietario.post(`/api/libro-de-compras/pagos/${pagoId}/corregir`, {
        datos: { forma: 'banco' },
        motivo: 'Fue con cheque',
      }),
    );
    expect(await pagosDe(id)).toMatchObject({ pagos: [{ forma: 'banco' }] });

    await exito(e.cuenta.propietario.post(`/api/libro-de-compras/pagos/${corregido.pagoId}/quitar`, { motivo: 'No' }));
    expect(await pagosDe(id)).toMatchObject({ situacion: 'sin_pagar', pagos: [] });
  });

  it('anular una factura pagada pregunta por el dinero; el proveedor queda debiendo hasta devolverlo', async () => {
    const id = await registrar();
    await rechazo(anular(id), 'falta_que_paso_con_el_dinero');

    await exito(anular(id, { dinero: { respuesta: 'pendiente' } }));
    expect(await pagosDe(id)).toMatchObject({ situacion: 'le_deben', saldo: '-1120.00' });

    await exito(e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${id}/devoluciones`, EFECTIVO));
    expect(await pagosDe(id)).toMatchObject({ saldo: '0.00' });
  });

  it('anular con «Nunca se pagó» quita el pago', async () => {
    const id = await registrar();

    await exito(anular(id, { dinero: { respuesta: 'nunca_se_pago' } }));

    expect(await pagosDe(id)).toMatchObject({ saldo: '0.00', pagos: [] });
  });

  it('la lista de control filtra y suma', async () => {
    const id = await registrar({ pago: { situacion: 'pagada', forma: 'por_aclarar' } });

    const lista = await exito(e.cuenta.propietario.get('/api/libro-de-compras/compras-pagadas?situacion=por_aclarar'));

    expect(lista).toMatchObject({ total: '1120.00', filas: [{ documentoId: id, fechaDePago: HOY }] });
  });
});

describe('lo que piden las pantallas', () => {
  it('la lista de documentos y la de control dicen cómo va el pago y quién lo anotó', async () => {
    const id = await registrar({ pago: { situacion: 'pendiente' } });

    const documentos = await exito(e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}?destino=libro-de-compras&limite=200`));
    const fila = documentos.elementos.find((d: { id: string }) => d.id === id);
    expect(fila.pago).toEqual({ situacion: 'sin_pagar', forma: null });

    await exito(e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${id}/pagos`, EFECTIVO));
    const control = await exito(e.cuenta.propietario.get('/api/libro-de-compras/compras-pagadas'));
    const pagado = control.filas.find((f: { documentoId: string }) => f.documentoId === id);
    expect(pagado).toMatchObject({ situacion: 'pagada', forma: 'efectivo' });
    expect(control.usuarios).toContainEqual({ id: pagado.usuarioId, nombre: pagado.usuarioNombre });
    const deOtro = '/api/libro-de-compras/compras-pagadas?usuarioId=00000000-0000-4000-8000-000000000000';
    expect(await exito(e.cuenta.propietario.get(deOtro))).toMatchObject({ filas: [], total: '0.00' });
  });

  it('la lista de documentos se filtra por la situación del pago', async () => {
    const sinPagar = await registrar({ pago: { situacion: 'pendiente' } });
    const pagada = await registrar();
    const en = async (situacionDePago: string) => {
      const lista = await exito(
        e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}?situacionDePago=${situacionDePago}&limite=200`),
      );
      return (lista.elementos as { id: string }[]).map(({ id }) => id);
    };

    expect(await en('sin_pagar')).toContain(sinPagar);
    expect(await en('sin_pagar')).not.toContain(pagada);
    expect(await en('pagada')).toContain(pagada);
    expect(await en('pagada')).not.toContain(sinPagar);
  });

  it('las opciones del pago sin Bancos no traen movimientos y la lista se exporta', async () => {
    const opciones = await exito(e.cuenta.propietario.get('/api/libro-de-compras/opciones-de-pago'));
    expect(opciones.movimientos).toEqual([]);

    const archivo = await e.cuenta.propietario.get('/api/libro-de-compras/compras-pagadas/exportar');
    expect(archivo.estado).toBe(200);
  });
});

describe('las notas de crédito sobre una factura pagada', () => {
  const nota = (facturaId: string, extra: Record<string, unknown>) =>
    documentoDePrueba(e, {
      ...{ tipo: 'nota_de_credito', destino: 'libro-de-compras', documentoAfectadoId: facturaId },
      lineas: [{ conceptoId: e.conceptoId, total: '112.00' }],
      ...extra,
    });

  it('preguntan por el dinero y no se anulan mientras haya una devolución', async () => {
    const id = await registrar();
    await rechazo(e.cuenta.propietario.post(RUTA_DOCUMENTOS, nota(id, {})), 'falta_que_paso_con_el_dinero');

    const dinero = { respuesta: 'devuelto', devolucion: EFECTIVO };
    const creada = await exito(e.cuenta.propietario.post(RUTA_DOCUMENTOS, nota(id, { dinero })));

    expect(await pagosDe(id)).toMatchObject({ saldo: '0.00' });
    await rechazo(anular(creada.documento.id), 'quite_primero_el_pago');
  });
});
