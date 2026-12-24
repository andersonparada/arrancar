/** CXC-6d: la cuenta de apertura ofrece todos los saldos iniciales que aún deben, no solo los 200 más recientes. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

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

  it('sin el permiso de la cuenta de apertura no se ve', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Vera',
      apellidos: 'Cobros',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });

    expect((await otro.get(ruta())).estado).toBe(403);
  });
});
