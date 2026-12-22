/**
 * CU-8 sobre CU-7f (respuesta del 2026-12-21, decisión 3): una cosecha de subproducto recibida tras el cierre (a costo
 * cero, marcada `recibida_tras_cierre`) queda fuera del costo conjunto aunque el ciclo se reabra y se vuelva a cerrar.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let bodegaId = '';
let insumoId = '';
let maizId = '';
let rastrojoId = '';

const propietario = () => propietarioDe(e);

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'trascierre');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  const nuevo = (tipoDeInventario: 'producto_terminado' | 'materia_prima') =>
    crearArticuloDe(e.siembras.cuenta, referencias, {
      tipoDeInventario,
      manejaLotes: tipoDeInventario !== 'materia_prima',
    });
  [maizId, rastrojoId, insumoId] = [
    await nuevo('producto_terminado'),
    await nuevo('producto_terminado'),
    await nuevo('materia_prima'),
  ];
  await entrada(propietario(), {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' },
      { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false, precioDeReferencia: '0.10' },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const costoCero = await entorno.soporte.put('/api/configuracion/cultivos.cosechas.subproducto_tras_cierre', {
    nivel: 'empresa',
    valor: 'costo_cero',
    motivo: 'Prueba',
  });
  expect(costoCero.estado, JSON.stringify(costoCero.cuerpo)).toBe(204);
});

async function cicloCerrado(): Promise<{ cicloId: string; cierre: Record<string, unknown> }> {
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: 'P-TC', uso: 'cultivo_anual' });
  const creado = await propietario().post(RUTA_DE_CICLOS, cuerpoDeCiclo(e.siembras, parcelaId, { codigo: 'TC-1' }));
  const cicloId = creado.cuerpo.id as string;
  const aplicada = await propietario().post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: e.rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const cosecha = await propietario().post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-15', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '5', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  return { cicloId, cierre: cierre.cuerpo.cierre };
}

describe('lo recibido tras el cierre no entra al costo conjunto', () => {
  it('el rastrojo anotado después del cierre no impide cerrar de nuevo en la misma fecha ni cambia el costo', async () => {
    const { cicloId, cierre } = await cicloCerrado();

    const rastrojo = await propietario().post('/api/cultivos/cosechas', {
      ...{ cicloId, fecha: '2026-10-05', bodegaId },
      renglones: [{ articuloId: rastrojoId, cantidad: '1', metodoDeMedicion: 'bascula' }],
    });
    expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(201);
    expect(rastrojo.cuerpo.recibidaTrasCierre).toBe(true);
    const lista = await propietario().get(`/api/cultivos/cosechas?cicloId=${cicloId}`);
    expect(lista.cuerpo.map((c: { recibidaTrasCierre: boolean }) => c.recibidaTrasCierre).sort()).toEqual([
      false,
      true,
    ]);
    const reabierto = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltaba un costo' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    const otraVez = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(200);
    expect(otraVez.cuerpo.cierre).toMatchObject({
      costoReal: cierre.costoReal,
      ajustado: cierre.ajustado,
      deterioro: cierre.deterioro,
      metodo: { origen: 'copia_del_ciclo' },
    });
  });
});
