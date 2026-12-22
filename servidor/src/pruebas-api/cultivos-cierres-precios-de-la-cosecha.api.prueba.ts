/**
 * CU-8c, hallazgos de la revisión (segunda vuelta), punto 2: la propuesta del cierre trae, por artículo, el precio que
 * copiaron las cosechas (promedio ponderado, número de cosechas y rango) con su unidad, aparte del precio anotado para
 * los renglones sin precio copiado, y sin `costos.ver` no trae precios ni valores.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const COSECHAS = '/api/cultivos/cosechas';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let bodegaId = '';
let insumoId = '';
let rubroId = '';
let maizId = '';
let frijolId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

/** Un cultivo anual con los productos dados (el maíz es el principal). */
async function cultivoConProductos(productos: Array<Record<string, unknown>>): Promise<string> {
  contador += 1;
  const creado = await propietario().post('/api/cultivos/cultivos', {
    nombre: `Cultivo precios ${contador}`,
    clase: 'anual',
    diasDeCiclo: 120,
    activo: true,
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  await actualizarProductos(creado.cuerpo.id as string, productos);
  return creado.cuerpo.id as string;
}

async function actualizarProductos(cultivoId: string, productos: Array<Record<string, unknown>>): Promise<void> {
  const respuesta = await propietario().put(`/api/cultivos/cultivos/${cultivoId}/productos`, { productos });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function cicloDe(cultivoId: string): Promise<string> {
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `PC-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, parcelaId, { codigo: `PCC-${contador}`, cultivoId }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Insumos aplicados al ciclo: `cantidad` unidades a Q2.00 cada una. */
async function aplicar(cicloId: string, fecha: string, cantidad: string): Promise<void> {
  const aplicada = await propietario().post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha, bodegaId, rubroId },
    renglones: [{ articuloId: insumoId, cantidad }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

const cosechar = (cicloId: string, fecha: string, renglones: Array<[string, string]>) =>
  cosecharComo(propietario(), { cicloId, fecha, renglones });

const cosecharComo = (
  cliente: ClienteApi,
  { cicloId, fecha, renglones }: { cicloId: string; fecha: string; renglones: Array<[string, string]> },
) =>
  cliente.post(COSECHAS, {
    ...{ cicloId, fecha, bodegaId },
    renglones: renglones.map(([articuloId, cantidad]) => ({ articuloId, cantidad, metodoDeMedicion: 'bascula' })),
  });

const cerrar = (cicloId: string, cuerpo: Record<string, unknown>) =>
  propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, cuerpo);

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'preciosdecosecha');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  const terminado = { tipoDeInventario: 'producto_terminado', manejaLotes: true } as const;
  maizId = await crearArticuloDe(e.siembras.cuenta, referencias, terminado);
  frijolId = await crearArticuloDe(e.siembras.cuenta, referencias, terminado);
  insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario(), {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '1000', costoTotal: '2000.00' }],
  });
  rubroId = e.rubroId;
});

const propuesta = (cicloId: string, cuerpo: Record<string, unknown>, cliente: ClienteApi = propietario()) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, cuerpo);

/** Maíz sin precio al cosechar; frijol a Q2.00 y luego a Q3.00 (cinco unidades cada vez). */
async function cicloConDosCosechasDeFrijol(): Promise<string> {
  const cultivoId = await cultivoConProductos([{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }]);
  const cicloId = await cicloDe(cultivoId);
  await aplicar(cicloId, '2026-05-10', '10');
  expect((await cosechar(cicloId, '2026-09-10', [[maizId, '10']])).estado).toBe(201);
  const productos = (frijol: string) => [
    { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '1.00' },
    { articuloId: frijolId, papel: 'coproducto', cuentaEnProduccion: true, precioDeReferencia: frijol },
  ];
  await actualizarProductos(cultivoId, productos('2.00'));
  expect((await cosechar(cicloId, '2026-09-12', [[frijolId, '5']])).estado).toBe(201);
  await actualizarProductos(cultivoId, productos('3.00'));
  expect((await cosechar(cicloId, '2026-09-14', [[frijolId, '5']])).estado).toBe(201);
  return cicloId;
}

describe('los precios de la propuesta del cierre', () => {
  it('trae el de la cosecha por artículo con su promedio, rango y unidad, y aparte el anotado del que no tenía', async () => {
    const cicloId = await cicloConDosCosechasDeFrijol();
    const cuerpo = { fecha: '2026-09-30', preciosEnFinca: [{ articuloId: maizId, precio: '1.50' }] };

    const respuesta = await propuesta(cicloId, cuerpo);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const precios = respuesta.cuerpo.preciosDeReferencia as Array<Record<string, unknown>>;
    expect(precios).toHaveLength(2);
    expect(precios).toContainEqual(
      expect.objectContaining({ articuloId: maizId, origen: 'anotado', precio: '1.500000', cosecha: null }),
    );
    const delFrijol = precios.find((precio) => precio.articuloId === frijolId);
    expect(delFrijol).toMatchObject({ origen: 'cosecha', precio: '2.500000', unidad: expect.any(String) });
    expect(delFrijol?.cosecha).toEqual({
      ...{ cantidad: '10.0000', valor: '25.00', cosechas: 2, ultimaFecha: '2026-09-14' },
      rango: { minimo: '2.000000', maximo: '3.000000', ultimoPrecio: '3.000000' },
    });
  });

  it('los valores cuadran con el reparto: el cierre con esos mismos precios cuadra con el saldo del ciclo', async () => {
    const cicloId = await cicloConDosCosechasDeFrijol();
    const cuerpo = { fecha: '2026-09-30', preciosEnFinca: [{ articuloId: maizId, precio: '1.50' }] };
    const vista = (await propuesta(cicloId, cuerpo)).cuerpo;

    const cierre = await cerrar(cicloId, cuerpo);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const { diferencia, ajustado, deterioro } = cierre.cuerpo.cierre;
    expect(Number(ajustado) + Number(deterioro)).toBeCloseTo(Number(diferencia), 2);
    expect(vista.ajustado).toBe(ajustado);
    const [maiz, frijol] = ['anotado', 'cosecha'].map((origen) =>
      (vista.preciosDeReferencia as Array<Record<string, any>>).find((precio) => precio.origen === origen),
    );
    const pesos = Number(frijol?.cosecha.valor) + 10 * Number(maiz?.precio);
    expect(pesos).toBeCloseTo(40, 2);
  });

  it('sin costos.ver no trae precios, valores ni rango, pero sí la cantidad, el número y la última fecha de las cosechas', async () => {
    const cicloId = await cicloConDosCosechasDeFrijol();
    const sinCostos = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
      ...{ nombres: 'Sincostos', apellidos: 'Precios' },
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar'],
    });
    const usuarioId = (await sinCostos.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [e.siembras.localidadId],
    });
    await propietario().put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });

    const respuesta = await propuesta(cicloId, { fecha: '2026-09-30' }, sinCostos);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const delFrijol = (respuesta.cuerpo.preciosDeReferencia as Array<Record<string, any>>).find(
      (precio) => precio.articuloId === frijolId,
    );
    expect(delFrijol?.precio).toBeNull();
    expect(delFrijol?.cosecha).toMatchObject({ valor: null, cosechas: 2, cantidad: '10.0000' });
    expect(delFrijol?.cosecha.ultimaFecha).toBe('2026-09-14');
    expect(delFrijol?.cosecha.rango).toBeNull();
  });
});
