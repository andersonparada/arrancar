/**
 * LC-DP con Contabilidad: la compra va a Proveedores, el pago es otra partida, aclarar saca de la transitoria y quitar
 * el pago la deshace.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { documentoDePrueba, prepararEscenario, RUTA_DOCUMENTOS, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  RUTA_DE_PARTIDAS,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeHechos;
let efectivo: string;
let porAclarar: string;

const cuentaDeDetalle = async (codigo: string, nombre: string) => {
  const respuesta = await e.cuenta.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

beforeAll(async () => {
  const base = await prepararEscenario(entorno, 'pagadascontables', ['terceros', 'libro-de-compras', 'contabilidad']);
  const carga = await base.cuenta.propietario.put(`/api/empresas/${base.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: `${HOY.slice(0, 4)}-01-01`,
  });
  expect(carga.estado).toBe(200);
  e = { ...base, cuentas: await iniciarContabilidad(base, `${HOY.slice(0, 4)}-01-01`) };
  efectivo = await cuentaDeDetalle('1.4', 'Caja');
  porAclarar = await cuentaDeDetalle('1.5', 'Compras pagadas por aclarar');
  await enlazarRol(e, { rol: 'efectivo_de_compras_pagadas', llave: null, cuentaId: efectivo });
  await enlazarRol(e, { rol: 'compras_pagadas_por_aclarar', llave: null, cuentaId: porAclarar });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
});

async function partidasDe(modulo: string, documentoId: string) {
  const origen = `origenModulo=${modulo}&origenDocumentoId=${documentoId}`;
  const { cuerpo: pagina } = await e.cuenta.propietario.get(`${RUTA_DE_PARTIDAS}?${origen}`);
  const partidas = [];
  for (const { id } of pagina.elementos) {
    const { cuerpo } = await e.cuenta.propietario.get(`${RUTA_DE_PARTIDAS}/${id}`);
    const lineas = cuerpo.lineas.map((l: Record<string, string>) => [l.cuentaId, l.debe, l.haber]);
    partidas.push({ estado: cuerpo.estado as string, lineas });
  }
  return partidas;
}

async function registrar(pago: Record<string, unknown>) {
  const documento = documentoDePrueba(e, { destino: 'libro-de-compras', pago });
  const { estado, cuerpo } = await e.cuenta.propietario.post(RUTA_DOCUMENTOS, documento);
  expect(estado, JSON.stringify(cuerpo)).toBe(201);
  const id = cuerpo.documento.id as string;
  const pagos = await e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}/${id}/pagos`);
  return { id, pagoId: pagos.cuerpo.pagos[0]?.id as string };
}

describe('las partidas de una compra ya pagada', () => {
  it('son dos: la compra contra Proveedores y el pago que lo salda', async () => {
    const { id, pagoId } = await registrar({ situacion: 'pagada', forma: 'efectivo' });

    const [compra] = await partidasDe('libro-de-compras.documentos', id);
    expect(compra!.lineas).toContainEqual([e.cuentas.proveedores, '0.00', '1120.00']);
    const [pago] = await partidasDe('libro-de-compras.pagos', pagoId);
    expect(pago!.lineas).toEqual([
      [e.cuentas.proveedores, '1120.00', '0.00'],
      [efectivo, '0.00', '1120.00'],
    ]);
  });

  it('«No sé todavía» espera en la transitoria; aclararlo la vacía', async () => {
    const { pagoId } = await registrar({ situacion: 'pagada', forma: 'por_aclarar' });
    const [pago] = await partidasDe('libro-de-compras.pagos', pagoId);
    expect(pago!.lineas).toContainEqual([porAclarar, '0.00', '1120.00']);

    const aclarado = await e.cuenta.propietario.post(`/api/libro-de-compras/pagos/${pagoId}/aclarar`, {
      forma: 'efectivo',
    });
    expect(aclarado.estado, JSON.stringify(aclarado.cuerpo)).toBeLessThan(300);

    const [aclaracion] = await partidasDe('libro-de-compras.pagos', aclarado.cuerpo.pagoId);
    expect(aclaracion!.lineas).toEqual([
      [porAclarar, '1120.00', '0.00'],
      [efectivo, '0.00', '1120.00'],
    ]);
  });

  it('quitar el pago deja la deuda otra vez', async () => {
    const { pagoId } = await registrar({ situacion: 'pagada', forma: 'efectivo' });

    await e.cuenta.propietario.post(`/api/libro-de-compras/pagos/${pagoId}/quitar`, { motivo: 'No se pagó' });

    const partidas = await partidasDe('libro-de-compras.pagos', pagoId);
    expect(partidas.filter(({ estado }) => estado === 'vigente')).toEqual([]);
  });
});

describe('lo que quedó en «No sé todavía» al cerrar', () => {
  it('avisa en el mes e impide cerrar el año', async () => {
    await registrar({ situacion: 'pagada', forma: 'por_aclarar' });
    const anio = HOY.slice(0, 4);

    const ruta = `/api/contabilidad/ejercicios/${anio}/cierre/revision`;
    const { estado, cuerpo } = await e.cuenta.propietario.post(ruta, {});

    expect(estado, JSON.stringify(cuerpo)).toBe(200);
    expect(JSON.stringify(cuerpo)).toContain('falta aclarar con qué se pagaron');
  });
});
