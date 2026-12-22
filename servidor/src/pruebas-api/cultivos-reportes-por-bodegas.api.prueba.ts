/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de la tercera revisión): los reportes cortados por las bodegas avisan
 * y dejan vacías las razones con alcances distintos; la rentabilidad por parcela reparte el costo de lo vendido con los
 * pesos del ingreso y deja el costo acumulado por parcela como información de gestión.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticuloDe } from './cultivos.soporte.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let propietario: ClienteApi;
let segundaBodega = '';
let unaBodega: ClienteApi;
/** Quien ve todas las bodegas (el propietario, con acceso total): el contraste del usuario con una sola. */
let verTodo: ClienteApi;

const reporte = (clave: string, cliente: ClienteApi = propietario) => leerReporte(clave, cliente);
const seccion = async (clave: string, de: string, cliente: ClienteApi = propietario) =>
  (await reporte(clave, cliente)).secciones.find((s) => s.clave === de)!;

/** Entra un insumo con su costo y lo aplica al ciclo, a una parcela o a todo el ciclo. */
async function aplicarInsumoCaro(costo: string, parcelaId?: string): Promise<void> {
  const insumoId = await crearArticuloDe(x.siembras.cuenta, x.referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    ...{ bodegaId: x.bodegaId, fecha: '2026-03-02' },
    renglones: [{ articuloId: insumoId, cantidad: '10', costoTotal: costo }],
  });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId: x.cicloId, fecha: '2026-06-10', bodegaId: x.bodegaId, rubroId: x.rubroId, parcelaId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

async function cosecharEn(bodegaId: string, parcelaId: string): Promise<string> {
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: x.cicloId, fecha: '2026-09-22', bodegaId, parcelaId },
    renglones: [{ articuloId: x.maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cosecha.cuerpo.id as string;
}

async function usuarioConBodegas(nombres: string, bodegaIds: string[]): Promise<ClienteApi> {
  const cliente = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
    ...{ nombres, apellidos: 'Bodegas' },
    permisos: ['cultivos.reportes.ver', 'cultivos.costos.ver'],
  });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const accesos = [
    await propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [x.siembras.localidadId] }),
    await propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds }),
    await propietario.put(`/api/cuentas-por-cobrar/cajas/accesos/${id}`, { cajaIds: [x.ventas.cajaId] }),
  ];
  expect(accesos.map((a) => a.estado)).toEqual([200, 200, 200]);
  return cliente;
}

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Por bodegas');
  propietario = x.propietario;
  await aplicarInsumoCaro('100000.00');
  await aplicarInsumoCaro('10000.00', x.parcelas.primera);
});

describe('rentabilidad por parcela con el costo de lo vendido', () => {
  it('con un ciclo de mucho costo y poca venta, ninguna parcela sale con pérdida falsa y la suma cuadra con el ciclo', async () => {
    const reportado = await reporte('rentabilidad');
    const porParcela = reportado.secciones.find((s) => s.clave === 'por-parcela')!.filas;

    expect(reportado.filas[0]).toMatchObject({ ingresos: '50.00', costoVendido: '8.00', margen: '42.00' });
    expect(porParcela.find((f) => f.parcela === 'PL-1')).toMatchObject({ margen: '42.00', costoAcumulado: '60010.00' });
    expect(porParcela.every((f) => Number(f.margen ?? 0) >= 0)).toBe(true);
    const suma = porParcela.reduce((total, fila) => total + Number(fila.margen ?? 0), 0);
    expect(suma).toBeCloseTo(42, 2);
  });

  it('una parcela con costo y sin cosecha sale con su costo acumulado, marcada «Sin cosecha» y sin margen', async () => {
    const filas = (await seccion('rentabilidad', 'por-parcela')).filas;

    expect(filas.find((f) => f.parcela === 'PL-2')).toMatchObject({
      ...{ marca: expect.stringContaining('Sin cosecha'), margen: null, ingresos: null, costoVendido: null },
      ...{ costoAcumulado: '50010.00', cosechado: '0.0000', costoPorUnidad: null },
    });
  });

  it('con igual superficie, la parcela con más aplicaciones directas sale con más costo por unidad cosechada', async () => {
    segundaBodega = await crearBodega(propietario);
    await cosecharEn(segundaBodega, x.parcelas.segunda);

    const filas = (await seccion('rentabilidad', 'por-parcela')).filas;
    const [a, b] = ['PL-1', 'PL-2'].map((p) => filas.find((f) => f.parcela === p)!);

    expect(a).toMatchObject({ costoDirecto: '10000.00', cosechado: '50.0000' });
    expect(Number(a!.costoPorUnidad)).toBeGreaterThan(Number(b!.costoPorUnidad));
    expect(b!.marca ?? '').not.toContain('Sin cosecha');
  });
});

describe('quien no ve todas las bodegas', () => {
  beforeAll(async () => {
    unaBodega = await usuarioConBodegas('Unabodega', [x.bodegaId]);
    verTodo = propietario;
  });

  it('en la hoja de costo recibe el aviso, ve vacíos el costo por unidad y el rendimiento, y el costo por superficie igual', async () => {
    const completo = await reporte('hoja-de-costo', verTodo);
    const parcial = await reporte('hoja-de-costo', unaBodega);
    const fila = (r: typeof completo) => r.secciones.find((s) => s.clave === 'produccion')!.filas[0]!;

    expect(parcial.notas).toContain('Solo incluye las bodegas que usted ve.');
    expect(fila(parcial)).toMatchObject({ costoPorUnidad: null, rendimiento: null, cosechado: '50.0000' });
    expect(fila(parcial).costoPorSuperficie).toBe(fila(completo).costoPorSuperficie);
    expect(parcial.secciones[0]!.notas.join(' ')).toContain('No se calcula: usted no ve todas las bodegas');
    expect(fila(completo).cosechado).toBe('100.0000');
    expect(fila(completo).costoPorUnidad).not.toBeNull();
    expect(fila(completo).rendimiento).not.toBeNull();
  });

  it('en rendimientos, con su sección por parcela, el rendimiento sale vacío y con todas las bodegas, completo', async () => {
    const parcial = await reporte('rendimientos', unaBodega);
    const completo = await reporte('rendimientos', verTodo);

    expect(parcial.notas).toContain('Solo incluye las bodegas que usted ve.');
    expect(parcial.filas[0]).toMatchObject({ cosechado: '50.0000', rendimiento: null });
    expect(parcial.secciones[0]!.filas.every((f) => f.rendimiento === null)).toBe(true);
    expect(completo.filas[0]).toMatchObject({ cosechado: '100.0000', rendimiento: '100.00' });
    expect(completo.secciones[0]!.filas.some((f) => f.rendimiento !== null)).toBe(true);
  });

  it('la rentabilidad por parcela deja vacío el costo por unidad cosechada, y los demás reportes avisan', async () => {
    const parcial = await seccion('rentabilidad', 'por-parcela', unaBodega);

    expect(parcial.filas.every((f) => f.costoPorUnidad === null)).toBe(true);
    for (const clave of ['registro-de-aplicaciones', 'recibido-tras-el-cierre']) {
      expect((await reporte(clave, unaBodega)).notas, clave).toContain('Solo incluye las bodegas que usted ve.');
      expect((await reporte(clave, verTodo)).notas, clave).not.toContain('Solo incluye las bodegas que usted ve.');
    }
  });

  it('con las dos bodegas asignadas una por una sigue sin el alcance total: recibe el aviso y las razones vacías', async () => {
    const lasDos = await usuarioConBodegas('Lasdosbodegas', [x.bodegaId, segundaBodega]);

    const reportado = await reporte('rendimientos', lasDos);

    expect(reportado.notas).toContain('Solo incluye las bodegas que usted ve.');
    expect(reportado.filas[0]).toMatchObject({ cosechado: '100.0000', rendimiento: null });
  });

  it('lo recibido tras el cierre pierde su porcentaje y su marca del umbral; con todas las bodegas, los conserva', async () => {
    await comoPropietario(
      'update cultivos.cosechas set recibida_tras_cierre = true where ciclo_id = $1 and bodega_id = $2',
      [x.cicloId, x.bodegaId],
    );

    const parcial = await reporte('recibido-tras-el-cierre', unaBodega);
    const completo = await reporte('recibido-tras-el-cierre', verTodo);

    expect(parcial.filas).toEqual([
      expect.objectContaining({ ciclo: 'LOT-CIC', porcentaje: null, pasaElUmbral: null }),
    ]);
    expect(parcial.filas[0]!.valorNeto).not.toBeNull();
    expect(completo.filas).toEqual([expect.objectContaining({ ciclo: 'LOT-CIC', porcentaje: '50.00' })]);
    expect(completo.filas[0]!.pasaElUmbral).not.toBeNull();
  });
});
