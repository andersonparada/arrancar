/**
 * Las otras dos valuaciones de la cosecha en la contabilidad (CU-CT-b): a valor de referencia en una formación, contra el
 * ingreso por producción en formación, y el subproducto de un ciclo cerrado como otros ingresos, con su enlace propio o con
 * «Otros ingresos». Anular reversa contra la cuenta de la partida original aunque el enlace haya cambiado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const COSECHAS = '/api/cultivos/cosechas';
const TRAS_CIERRE = '/api/configuracion/cultivos.cosechas.subproducto_tras_cierre';
const AVISO = 'ingreso_de_formacion_antes_de_venta';
const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let maizId = '';
let rastrojoId = '';
let cafeId = '';
let contador = 0;
let producto = '';

/** Una cuenta de ingreso nueva (de resultados y acreedora). */
const cuentaDeIngreso = () =>
  crearCuentaDeDetalle(propietario, {
    ...{ codigo: `4.${(contador += 1)}`, nombre: `Ingreso ${contador}`, resultados: true, naturaleza: 'acreedora' },
  });

const enlazar = async (rol: string, cuentaId: string, llave: string | null = null) => {
  const respuesta = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

async function prepararContabilidad(): Promise<void> {
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  for (const [codigo, nombre, tipo, naturaleza] of [
    ['1', 'Activo', 'balance', 'deudora'],
    ['4', 'Ingresos', 'resultados', 'acreedora'],
  ]) {
    await propietario.post('/api/contabilidad/cuentas', { codigo, nombre, tipo, naturaleza, esDeDetalle: false });
  }
  const inventario = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '1.4', nombre: 'Producto terminado', esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'inventarios', claseDeFlujo: 'operacion' },
  });
  expect(inventario.estado, JSON.stringify(inventario.cuerpo)).toBe(201);
  producto = inventario.cuerpo.id as string;
  await enlazar('inventario', producto, 'producto_terminado');
}

async function productosDe(cultivoId: string, productos: object[]): Promise<void> {
  const guardados = await propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, { productos });
  expect(guardados.estado, JSON.stringify(guardados.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'hechosvaluacion', ['activos-fijos', 'contabilidad']);
  propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await prepararContabilidad();
  const referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const articulo = () =>
    crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  [maizId, rastrojoId, cafeId] = [await articulo(), await articulo(), await articulo()];
  const principal = { papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '200' };
  const rastrojo = { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false };
  await productosDe(e.anualId, [
    { articuloId: maizId, ...principal },
    { ...rastrojo, precioDeReferencia: '50' },
  ]);
  await productosDe(e.permanenteId, [{ articuloId: cafeId, ...principal }]);
});

afterAll(async () => {
  await entorno.soporte.delete(`${TRAS_CIERRE}?nivel=empresa&motivo=Limpieza`);
});

const cosechar = async (cicloId: string, articuloId: string, fecha: string) => {
  const cosecha = await propietario.post(COSECHAS, {
    ...{ cicloId, fecha, bodegaId },
    renglones: [{ articuloId, cantidad: '2', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  const avisos = (cosecha.cuerpo.avisos as Array<{ codigo: string }>).map((aviso) => aviso.codigo);
  return { id: cosecha.cuerpo.id as string, avisos };
};

const anular = async (cosechaId: string) => {
  const respuesta = await propietario.post(`${COSECHAS}/${cosechaId}/anular`, { motivo: 'Se anotó dos veces' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const saldos = (...cuentaIds: string[]) => Promise.all(cuentaIds.map(saldoDeLaCuenta));

async function cicloAnual(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `VA-${(contador += 1)}`, uso: 'cultivo_anual' });
  const cuerpo = cuerpoDeCiclo(e, parcelaId, { codigo: `VA-${contador}` });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Un ciclo con maíz cosechado y ya cerrado, listo para recibir rastrojo como otros ingresos. */
async function cicloCerrado(): Promise<string> {
  const cicloId = await cicloAnual();
  const maiz = await cosechar(cicloId, maizId, '2026-09-15');
  expect(maiz.avisos).not.toContain(AVISO);
  await comoPropietario("update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-10-01' where id = $1", [
    cicloId,
  ]);
  return cicloId;
}

async function fijarOtrosIngresos(): Promise<void> {
  const cambio = await entorno.soporte.put(TRAS_CIERRE, {
    ...{ nivel: 'empresa', valor: 'otros_ingresos', motivo: 'Prueba' },
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

describe('cosecha de formación a valor de referencia', () => {
  it('acredita el ingreso en formación, avisa, y anularla reversa la cuenta original aunque cambie el enlace', async () => {
    const [ingreso, otraCuenta] = [await cuentaDeIngreso(), await cuentaDeIngreso()];
    await enlazar('ingresos_por_produccion_en_formacion', ingreso);
    const parcelaId = await crearParcelaSembrable(e, { codigo: 'VA-PL', uso: 'cultivo_permanente' });
    const plantacion = await propietario.post(RUTA_DE_PLANTACIONES, {
      ...{ codigo: 'PL-VA', localidadId: e.localidadId, cultivoId: e.permanenteId },
      ...{ fechaDeSiembra: '2026-03-01', plantas: 100 },
      parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
    });
    expect(plantacion.estado, JSON.stringify(plantacion.cuerpo)).toBe(201);
    const antes = await saldos(producto, ingreso, otraCuenta);

    const cosecha = await cosechar(plantacion.cuerpo.cicloDeFormacionId as string, cafeId, '2026-09-15');

    expect(cosecha.avisos).toContain(AVISO);
    expect(await saldos(producto, ingreso)).toEqual([antes[0]! + 40_000, antes[1]! - 40_000]);
    await enlazar('ingresos_por_produccion_en_formacion', otraCuenta);
    await anular(cosecha.id);
    expect(await saldos(producto, ingreso, otraCuenta)).toEqual(antes);
  });
});

describe('subproducto de un ciclo cerrado como otros ingresos', () => {
  it.each([
    ['sin enlace propio va a «Otros ingresos»', 'otros_ingresos'],
    ['con su enlace va a la cuenta de subproductos', 'otros_ingresos_de_subproductos'],
  ])('%s, y anularla reversa la cuenta original', async (_caso, rol) => {
    await fijarOtrosIngresos();
    const [ingreso, otraCuenta] = [await cuentaDeIngreso(), await cuentaDeIngreso()];
    await enlazar(rol, ingreso);
    const cicloId = await cicloCerrado();
    const antes = await saldos(producto, ingreso, otraCuenta);

    const cosecha = await cosechar(cicloId, rastrojoId, '2026-10-05');

    expect(cosecha.avisos).not.toContain(AVISO);
    expect(await saldos(producto, ingreso)).toEqual([antes[0]! + 10_000, antes[1]! - 10_000]);
    await enlazar(rol, otraCuenta);
    await anular(cosecha.id);
    expect(await saldos(producto, ingreso, otraCuenta)).toEqual(antes);
  });
});
