/**
 * CXC-6d: la cuenta de apertura ofrece todos los saldos iniciales que aún deben, no solo los 200 más recientes; la ficha
 * dice lo rebajado antes del inicio y el estado de cuenta nombra la cuenta de apertura.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let soloApertura: ClienteApi;

const ruta = () => `${RUTA_DE_CARTERA}/clientes/${e.clienteId}/cargos-para-apertura`;

/** 201 saldos iniciales más nuevos que el que se busca. */
const sembrarRecientes = () =>
  comoPropietario(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
     select $1, $2, 'saldo_inicial', 'cargo', 'factura', $3, 'R-' || n, '2025-12-20', '2026-01-20', 10, 10
     from generate_series(1, 201) as n returning id`,
    [e.escenario.cuenta.empresaId, e.escenario.cuenta.cuentaId, e.clienteId],
  );

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcparaapertura');
  soloApertura = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    nombres: 'Ada',
    apellidos: 'Apertura',
    permisos: ['cuentas-por-cobrar.cobros.aplicar-a-apertura'],
  });
  const carga = `/api/empresas/${e.escenario.cuenta.empresaId}/carga-inicial`;
  expect((await e.propietario.put(carga, { fechaDeInicio: '2026-01-01' })).estado).toBeLessThan(300);
});

describe('los cargos para la cuenta de apertura', () => {
  it('trae el más viejo aunque haya 201 más recientes, también para quien solo tiene ese permiso', async () => {
    const viejo = await e.propietario.post(`${RUTA_DE_CARTERA}/saldos-iniciales`, {
      ...{ clienteId: e.clienteId, tipo: 'otro_cargo', numero: '1', fechaEmision: '2025-01-15' },
      ...{ total: '500.00', saldoPendiente: '300.00' },
    });
    expect(viejo.estado, JSON.stringify(viejo.cuerpo)).toBe(201);
    await sembrarRecientes();

    const respuesta = await soloApertura.get(ruta());

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toHaveLength(202);
    expect(respuesta.cuerpo[0]).toMatchObject({
      ...{ tipo: 'otro_cargo', etiqueta: '1', fecha: '2025-01-15', saldo: '300.00' },
      ...{ clase: 'control', tieneMovimientos: false },
    });
    expect(respuesta.cuerpo[1]).toMatchObject({ clase: 'formal', saldo: '10.00' });
  });

  it('la ficha separa lo rebajado antes del inicio y el estado de cuenta dice que fue sin dinero', async () => {
    const creado = await e.propietario.post(`${RUTA_DE_CARTERA}/saldos-iniciales`, {
      ...{ clienteId: e.clienteId, tipo: 'factura', numero: '900', fechaEmision: '2025-02-15' },
      ...{ total: '11200.00', saldoPendiente: '1200.00' },
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    const [cargo] = (await soloApertura.get(ruta())).cuerpo.filter((c: { etiqueta: string }) => c.etiqueta === '900');
    const ficha = await e.propietario.get(`${RUTA_DE_CARTERA}/documentos/${cargo.id}`);
    expect(ficha.cuerpo).toMatchObject({ rebajadoAntesDelInicio: '10000.00', aplicado: '0.00', saldo: '1200.00' });

    const carga = `/api/empresas/${e.escenario.cuenta.empresaId}/carga-inicial`;
    expect((await e.propietario.post(`${carga}/cerrar`, {})).estado).toBeLessThan(300);
    const cobro = await soloApertura.post(`${RUTA_DE_CARTERA}/cobros/apertura`, {
      clienteId: e.clienteId,
      aplicaciones: [{ cargoId: cargo.id, monto: '200.00' }],
      motivo: 'Cobrado antes del corte',
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const estado = await e.propietario.get(
      `${RUTA_DE_CARTERA}/reportes/estado-de-cuenta?clienteId=${e.clienteId}&desde=${haceDias(700)}&hasta=${HOY}`,
    );
    const conceptos = estado.cuerpo.lineas?.map((linea: { concepto: string }) => linea.concepto);
    expect(conceptos, JSON.stringify(estado.cuerpo)).toContain('apertura');
  });

  it('sin el permiso de la cuenta de apertura no se ve', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Vera',
      apellidos: 'Cobros',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });

    expect((await otro.get(ruta())).estado).toBe(403);
  });
});
