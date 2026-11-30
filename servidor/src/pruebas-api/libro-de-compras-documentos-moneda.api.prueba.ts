/** MM-L2: documentos de compra en moneda extranjera, la bandeja con moneda y la orden `regimen_en_la_fecha`. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  consultar,
  documentoDePrueba,
  haceDias,
  HOY,
  instalarDestinoFalso,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type DestinoFalso,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let con: EscenarioDeDocumentos;
let sin: EscenarioDeDocumentos;
let destino: DestinoFalso;

const enDolares = (cambios: Record<string, unknown> = {}) => documentoDePrueba(con, { moneda: 'USD', ...cambios });

beforeAll(async () => {
  destino = instalarDestinoFalso();
  con = await prepararEscenario(entorno, 'monedaconmm', ['terceros', 'libro-de-compras', 'multimoneda']);
  sin = await prepararEscenario(entorno, 'monedasinmm');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: con.cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: HOY,
    referencia: '7.5',
    motivo: 'Prueba de documentos en dólares',
  });
  expect(tipo.estado).toBe(201);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await consultar(
    `delete from core.tipos_de_cambio where moneda = 'USD' and motivo = 'Prueba de documentos en dólares'`,
  );
});

describe('registrar un documento en dólares', () => {
  it('guarda la moneda, el tipo y el total en moneda, y el libro queda en quetzales', async () => {
    const respuesta = await con.cuenta.propietario.post(RUTA_DOCUMENTOS, enDolares());

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.documento).toMatchObject({
      moneda: 'USD',
      tipoDeCambio: '7.5',
      fechaDelTipoDeCambio: HOY,
      totalEnMoneda: '1120.00',
      totales: { total: '8400.00', base: '7500.00', iva: '900.00' },
    });
    const [fila] = await consultar<Record<string, string>>(
      'select moneda, tipo_de_cambio, total_en_moneda, total from libro_de_compras.documentos where id = $1',
      [respuesta.cuerpo.documento.id],
    );
    expect(fila).toMatchObject({ moneda: 'USD', total_en_moneda: '1120.00', total: '8400.00' });
    expect(Number(fila!.tipo_de_cambio)).toBe(7.5);
  });

  it('la ficha y la lista traen la moneda y el total en moneda', async () => {
    const creado = await con.cuenta.propietario.post(RUTA_DOCUMENTOS, enDolares());
    const id = creado.cuerpo.documento.id as string;

    const ficha = await con.cuenta.propietario.get(`${RUTA_DOCUMENTOS}/${id}`);
    const lista = await con.cuenta.propietario.get(`${RUTA_DOCUMENTOS}?limite=50`);

    expect(ficha.cuerpo).toMatchObject({ moneda: 'USD', totalEnMoneda: '1120.00' });
    expect(ficha.cuerpo.lineas[0]).toMatchObject({ totalEnMoneda: '1120.00', total: '8400.00' });
    expect(lista.cuerpo.elementos.find((f: { id: string }) => f.id === id)).toMatchObject({
      moneda: 'USD',
      totalEnMoneda: '1120.00',
      total: '8400.00',
    });
  });

  it('el destino recibe la moneda y el total en moneda, y los quetzales de siempre', async () => {
    destino.recibidos.length = 0;

    await con.cuenta.propietario.post(RUTA_DOCUMENTOS, enDolares());

    expect(destino.recibidos[0]).toMatchObject({
      moneda: 'USD',
      tipoDeCambio: '7.5',
      totalCentavos: 840000,
      totalEnMonedaCentavos: 112000,
    });
  });

  it('sin tipo para la fecha pide a soporte cargarlo', async () => {
    const respuesta = await con.cuenta.propietario.post(
      RUTA_DOCUMENTOS,
      enDolares({ fechaEmision: haceDias(40), fechaRecepcion: HOY }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_cambio_no_disponible');
  });

  it('con Multimoneda apagado solo se admite el quetzal', async () => {
    const respuesta = await sin.cuenta.propietario.post(RUTA_DOCUMENTOS, documentoDePrueba(sin, { moneda: 'USD' }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('moneda_no_disponible');
  });

  it('rechaza una moneda mal escrita', async () => {
    const respuesta = await con.cuenta.propietario.post(RUTA_DOCUMENTOS, enDolares({ moneda: 'DOLARES' }));

    expect(respuesta.estado).toBe(400);
  });
});

describe('la orden libro-de-compras.regimen_en_la_fecha', () => {
  async function operadorDe(escenario: EscenarioDeDocumentos): Promise<Operador> {
    const [usuario] = await consultar<{ id: string }>('select id from core.usuarios where usuario = $1', [
      escenario.cuenta.usuario,
    ]);
    const { cuentaId, empresaId } = escenario.cuenta;
    return { usuarioId: usuario!.id, cuentaId, empresaId, esSuperacceso: false };
  }

  it('responde el régimen de IVA y de ISR de la empresa en la fecha', async () => {
    const respuesta = await mediador.enviar(await operadorDe(con), 'libro-de-compras.regimen_en_la_fecha', {
      fecha: HOY,
    });

    expect(respuesta).toEqual({ regimenIva: 'general', regimenIsr: 'utilidades' });
  });

  it('una fecha mal escrita se rechaza', async () => {
    await expect(
      mediador.enviar(await operadorDe(con), 'libro-de-compras.regimen_en_la_fecha', { fecha: '15/03/2026' }),
    ).rejects.toThrow();
  });
});
