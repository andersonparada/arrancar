/**
 * Lo que rodea a las reglas de Inventarios (CT-INV-b), por la API: la clave de lo ya salido, lo vendido en espera, el
 * enlace de recuperación de costos y el puente que ningún módulo informa.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { filasDeExcel, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, factura } from './soporte/escenario-de-notas.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const ENLACES = '/api/contabilidad/enlaces';
let h: EscenarioDeHechosDeInventarios;
let operador: Operador;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'reglasinv');
  operador = await operadorDeLaCuenta(h.e.cuenta);
});

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

describe('la clave de lo ya salido', () => {
  it('sin motivo no se cambia', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: h.e.cuenta.empresaId });
    const ruta = '/api/configuracion/contabilidad.inventarios.ajuste_de_lo_salido';
    const valor = { nivel: 'empresa', valor: 'costo_de_ventas' };

    const sinMotivo = await entorno.soporte.put(ruta, valor);

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    ok(await entorno.soporte.put(ruta, { ...valor, motivo: 'Lo pide el contador' }), 204);
    ok(await entorno.soporte.delete(`${ruta}?nivel=empresa&motivo=Se+regresa`), 204);
  });
});

describe('un flete con una parte vendida', () => {
  it('queda en espera entero y anularlo no deja nada por contabilizar', async () => {
    const articuloId = await crearArticulo(h.propietario, h.e.referencias);
    const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 1000 });
    await mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
      origen: { modulo: 'ventas-y-cobros', documentoId: randomUUID() },
      bodegaId: h.e.bodegaId,
      fecha: haceDias(6),
      renglones: [{ articuloId, cantidad: '5' }],
    });
    const cuentas = ['inventario', 'costo', 'puente'] as const;
    let fleteId = '';

    const alRegistrar = await h.cambios([...cuentas], async () => {
      const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
      ok(flete);
      fleteId = flete.cuerpo.id as string;
    });
    expect(alRegistrar).toEqual([0, 0, 0]);

    const alAnular = await h.cambios([...cuentas], async () => {
      ok(await h.propietario.post(`/api/inventarios/costos-adicionales/${fleteId}/anular`, { motivo: 'Mal' }), 200);
      ok(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}), 200);
    });
    expect(alAnular).toEqual([0, 0, 0]);
    // La anulación espera a que se contabilice el alta: al activar la regla, se asienta y se deshace (neto cero).
    expect(await h.hechosConError()).toEqual(
      expect.arrayContaining([
        { nombre: 'inventarios.costo_ajustado', error_codigo: 'regla_de_venta_pendiente' },
        { nombre: 'inventarios.documento_anulado', error_codigo: 'alta_por_contabilizar' },
      ]),
    );
  });
});

describe('el enlace de recuperación de costos', () => {
  const llaveDe = async () => {
    const roles = (await h.propietario.get(ENLACES)).cuerpo as Array<{ rol: string; enlaces: { llave: string }[] }>;
    return roles.find(({ rol }) => rol === 'otros_ingresos')!.enlaces.map(({ llave }) => llave);
  };

  it('se guarda solo con una cuenta de ingresos, se lista y viaja por Excel', async () => {
    const llave = 'recuperacion_de_costos';

    const conGasto = await enlazar(h.propietario, 'otros_ingresos', { cuentaId: h.cuentas.gasto, llave });
    expect(conGasto.estado).toBeGreaterThanOrEqual(400);
    ok(await enlazar(h.propietario, 'otros_ingresos', { cuentaId: h.cuentas.ingresos, llave }), 200);
    expect(await llaveDe()).toContain(llave);

    const exportado = await h.propietario.get(`${ENLACES}/exportar`);
    expect(await filasDeExcel(exportado.cuerpo)).toContainEqual([
      'Otros ingresos',
      'Recuperación de costos de años anteriores',
      '6.6',
    ]);
    const filas = [{ Rol: 'Otros ingresos', Llave: 'Recuperación de costos de años anteriores', Cuenta: '6.6' }];
    const contenido = await libroConFilas(h.propietario, ENLACES, filas);
    const importado = await importarExcel(h.propietario, ENLACES, { contenido, ensayo: false });
    expect(importado.cuerpo.errores).toEqual([]);
  });
});

describe('el puente de inventario con el módulo apagado', () => {
  it('el cierre lo avisa y pide motivo', async () => {
    await factura(h.e, 500);
    const apagado = await entorno.soporte.delete(`/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/inventarios`);
    ok(apagado, 200);
    const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));

    const { cuerpo } = await h.propietario.get(`${mes}/revision`);

    expect(cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'puente_sin_modulo', nivel: 'pide_motivo' }),
    );
  });
});
