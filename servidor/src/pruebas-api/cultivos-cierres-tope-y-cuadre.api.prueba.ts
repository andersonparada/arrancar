/**
 * CU-8, revisión del 2026-12-16: el principal y los coproductos no entran a la bodega por encima de su valor neto
 * realizable (lo que nadie absorbe sigue en el saldo del ciclo y sale como deterioro al cerrar), el aviso de costo sin
 * absorber solo lo ve quien ve costos y se puede apagar, el cierre con varios artículos y subproducto, y las labores sin
 * costo posteriores a la fecha de cierre.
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
const AVISAR = 'cultivos.cosechas.avisar_costo_sin_absorber';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let bodegaId = '';
let insumoId = '';
let rubroId = '';
let maizId = '';
let frijolId = '';
let rastrojoId = '';
let contador = 0;

const propietario = () => propietarioDe(e);

/** Un cultivo anual con los productos dados (el maíz es el principal). */
async function cultivoConProductos(productos: Array<Record<string, unknown>>): Promise<string> {
  contador += 1;
  const creado = await propietario().post('/api/cultivos/cultivos', {
    nombre: `Cultivo tope ${contador}`,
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
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `TP-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, parcelaId, { codigo: `TPC-${contador}`, cultivoId }),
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

const codigosDe = (respuesta: { cuerpo: { avisos: Array<{ codigo: string }> } }) =>
  respuesta.cuerpo.avisos.map((aviso) => aviso.codigo);

const productosDeTope = () => [
  { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '1.00' },
  ...[{ articuloId: frijolId, papel: 'coproducto', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
];

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'topeycuadre');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  const terminado = { tipoDeInventario: 'producto_terminado', manejaLotes: true } as const;
  maizId = await crearArticuloDe(e.siembras.cuenta, referencias, terminado);
  frijolId = await crearArticuloDe(e.siembras.cuenta, referencias, terminado);
  rastrojoId = await crearArticuloDe(e.siembras.cuenta, referencias, terminado);
  insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario(), {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '1000', costoTotal: '2000.00' }],
  });
  rubroId = e.rubroId;
});

describe('el tope del principal en su valor neto realizable', () => {
  it('en un ciclo con pérdida ninguna entrada pasa de su valor neto y el resto sale como deterioro al cerrar', async () => {
    const cultivoId = await cultivoConProductos([
      {
        articuloId: maizId,
        papel: 'principal',
        cuentaEnProduccion: true,
        precioDeReferencia: '1.00',
        costosDeVentaEstimados: '10',
      },
      { articuloId: frijolId, papel: 'coproducto', cuentaEnProduccion: true, precioDeReferencia: '2.00' },
    ]);
    const cicloId = await cicloDe(cultivoId);
    await aplicar(cicloId, '2026-05-10', '10');

    const cosecha = await cosechar(cicloId, '2026-09-15', [
      [maizId, '5'],
      [frijolId, '2'],
    ]);

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo.renglones.map((r: { costo: string }) => r.costo).sort()).toEqual(['4.00', '4.50']);
    expect(codigosDe(cosecha)).toContain('costo_sin_absorber');
    await aplicar(cicloId, '2026-09-20', '5');
    const cierre = await cerrar(cicloId, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ diferencia: '21.50', ajustado: '0.00', deterioro: '21.50' });
  });

  it('el aviso de costo sin absorber no lo ve quien no ve costos, y se apaga por empresa', async () => {
    const cultivoId = await cultivoConProductos(productosDeTope());
    const sinCostos = await sinCostosCosechador();
    const primero = await cicloDe(cultivoId);
    await aplicar(primero, '2026-05-10', '10');

    const cosecha = await cosecharComo(sinCostos, {
      cicloId: primero,
      fecha: '2026-09-15',
      renglones: [[maizId, '5']],
    });

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(codigosDe(cosecha)).not.toContain('costo_sin_absorber');
    await fijarAviso(false);
    const segundo = await cicloDe(cultivoId);
    await aplicar(segundo, '2026-05-10', '10');
    const apagado = await cosechar(segundo, '2026-09-15', [[maizId, '5']]);
    expect(codigosDe(apagado)).not.toContain('costo_sin_absorber');
    await fijarAviso(true);
  });
});

async function fijarAviso(valor: boolean): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${AVISAR}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

async function sinCostosCosechador(): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
    ...{ nombres: 'Sincostos', apellidos: 'Cosecha' },
    permisos: ['cultivos.ciclos.ver', 'cultivos.cosechas.ver', 'cultivos.cosechas.crear'],
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [e.siembras.localidadId] });
  await propietario().put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
  return usuario;
}

describe('el cierre con varios artículos', () => {
  it('con precio en finca para el principal y un subproducto cosechado antes: cuadra con Inventarios y con el auxiliar', async () => {
    const cultivoId = await cultivoConProductos([{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }]);
    const cicloId = await cicloDe(cultivoId);
    await aplicar(cicloId, '2026-05-10', '10');
    expect((await cosechar(cicloId, '2026-09-10', [[maizId, '10']])).estado).toBe(201);
    await actualizarProductos(cultivoId, [
      ...productosDeTope(),
      { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false, precioDeReferencia: '0.50' },
    ]);
    expect((await cosechar(cicloId, '2026-09-12', [[frijolId, '2']])).estado).toBe(201);
    const rastrojo = await cosechar(cicloId, '2026-09-14', [[rastrojoId, '4']]);
    expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(201);

    const cierre = await cerrar(cicloId, {
      fecha: '2026-09-30',
      preciosEnFinca: [{ articuloId: maizId, precio: '1.50' }],
    });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const { diferencia, ajustado, deterioro, preciosDeReferencia } = cierre.cuerpo.cierre;
    expect(Number(ajustado) + Number(deterioro)).toBeCloseTo(Number(diferencia), 2);
    expect(preciosDeReferencia).toEqual([
      expect.objectContaining({ articuloId: maizId, origen: 'anotado', precio: '1.500000' }),
    ]);
    const costos = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as Array<{
      monto: string;
    }>;
    expect(Math.round(costos.reduce((suma, fila) => suma + Number(fila.monto), 0) * 100)).toBe(0);
  });
});

describe('movimientos posteriores a la fecha de cierre', () => {
  it('una labor sin costo posterior rechaza el cierre y la lista', async () => {
    const cultivoId = await cultivoConProductos(productosDeTope());
    const cicloId = await cicloDe(cultivoId);
    await aplicar(cicloId, '2026-05-10', '1');
    expect((await cosechar(cicloId, '2026-09-10', [[maizId, '10']])).estado).toBe(201);
    const tipo = await propietario().post('/api/cultivos/tipos-de-labor', {
      nombre: `Tipo ${contador}`,
      rubroId,
      activo: true,
    });
    const labor = await propietario().post('/api/cultivos/labores', {
      ...{ cicloId, fecha: '2026-10-05', tipoDeLaborId: tipo.cuerpo.id, jornales: '0' },
    });
    expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);

    const cierre = await cerrar(cicloId, { fecha: '2026-09-30' });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(422);
    expect(cierre.cuerpo.error.codigo).toBe('costos_posteriores_al_cierre');
    expect(cierre.cuerpo.error.detalles.movimientos).toEqual([
      expect.objectContaining({ tipo: 'labor', fecha: '2026-10-05' }),
    ]);
  });
});
