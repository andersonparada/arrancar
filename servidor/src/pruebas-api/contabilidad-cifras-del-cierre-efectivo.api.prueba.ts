/**
 * CIERRE-CIFRAS: el efectivo contado al empezar es un saldo que ya existía. Va al inventario inicial y al efectivo al
 * inicio del flujo, no a los movimientos del mes; contado mal y anulado, vale solo el bueno.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { consultar, configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararGuardado, viajarA, type EscenarioDeGuardado } from './soporte/escenario-de-dinero-guardado.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { RUTA_DE_ESTADOS } from './soporte/escenario-de-estados-api.js';
import { RUTA_DE_PARTIDAS } from './soporte/escenario-de-partidas-api.js';
import { P, ventaDe } from './ventas-y-cobros.soporte.js';

const INICIO = '2026-12-01';
const CONTEOS = `/api/${P}/conteos-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let contadoBien: string;

/** Código, rubro, clase de flujo, naturaleza y el rol que la enlaza. */
const PLAN = {
  banco: ['1.1', 'efectivo', 'efectivo', 'deudora', null],
  guardado: ['1.2', 'efectivo', 'efectivo', 'deudora', 'valores_por_depositar'],
  inventario: ['1.3', 'inventarios', 'operacion', 'deudora', null],
  proveedores: ['1.4', 'proveedores', 'operacion', 'acreedora', null],
  puente: ['1.5', 'capital', 'financiamiento', 'acreedora', 'puente_de_apertura'],
  capital: ['1.6', 'capital', 'financiamiento', 'acreedora', null],
  retiros: ['1.7', 'capital', 'financiamiento', 'deudora', 'retiros_del_propietario'],
  ventas: ['6.1', 'ingresos_ordinarios', 'operacion', 'acreedora', 'ingresos_por_ventas'],
  gastos: ['6.2', 'gastos_de_administracion', 'operacion', 'deudora', 'gastos_del_dinero_guardado'],
} as const;

const cuentas = {} as Record<keyof typeof PLAN, string>;

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function crearElPlan(): Promise<void> {
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await bien(e.dueno.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Balance', ...raiz, tipo: 'balance' }));
  await bien(
    e.dueno.post('/api/contabilidad/cuentas', { codigo: '6', nombre: 'Resultados', ...raiz, tipo: 'resultados' }),
  );
  for (const [nombre, [codigo, rubro, claseDeFlujo, naturaleza, rol]] of Object.entries(PLAN)) {
    const tipo = codigo.startsWith('6') ? 'resultados' : 'balance';
    const datos = { codigo, nombre, rubro, claseDeFlujo, naturaleza, tipo, esDeDetalle: true };
    const { id } = await bien(e.dueno.post('/api/contabilidad/cuentas', datos));
    cuentas[nombre as keyof typeof PLAN] = id;
    if (rol) await bien(e.dueno.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId: id }));
  }
}

async function apertura(lineas: Array<[keyof typeof PLAN, 'debe' | 'haber', string]>): Promise<void> {
  const { id } = await bien(
    e.dueno.post(RUTA_DE_PARTIDAS, {
      ...{ tipo: 'apertura', fecha: INICIO, glosa: 'Apertura del contador' },
      lineas: lineas.map(([cuenta, lado, monto]) => ({
        cuentaId: cuentas[cuenta],
        debe: lado === 'debe' ? monto : '0',
        haber: lado === 'haber' ? monto : '0',
      })),
    }),
  );
  await bien(e.dueno.post(`${RUTA_DE_PARTIDAS}/${id}/contabilizar`, {}));
}

async function contarSaldoInicial(efectivo: string): Promise<string> {
  const conteo = await bien(e.dueno.post(CONTEOS, { efectivo }));
  const ajustado = await bien(
    e.dueno.post(`${CONTEOS}/${conteo.id}/ajustes`, { tipo: 'saldo_inicial', motivo: 'Ya estaba' }),
  );
  return (ajustado.ajustes.find((ajuste: { estado: string }) => ajuste.estado === 'vigente') as { id: string }).id;
}

const estado = (ruta: string, consulta: string) => bien(e.dueno.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`));

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'CifrasEfectivo',
    modulos: ['terceros', 'libro-de-compras', 'cuentas-por-cobrar', 'contabilidad'],
    desde: INICIO,
  });
  await configurarEmpresa(e.cuenta, { tipoDePersona: 'individual', regimenIva: 'pequeno_contribuyente' });
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO);
  await bien(e.dueno.put('/api/contabilidad/inicio', { fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' }));
  await crearElPlan();
  await apertura([
    ['banco', 'debe', '12000.00'],
    ['inventario', 'debe', '5000.00'],
    ['proveedores', 'haber', '2000.00'],
    ['puente', 'haber', '15000.00'],
  ]);
  await viajarA('2026-12-05', [e.dueno]);
  const malContado = await contarSaldoInicial('750.00');
  await bien(e.dueno.post(`/api/${P}/ajustes-de-conteo/${malContado}/anular`, { motivo: 'Se contó mal' }));
  contadoBien = await contarSaldoInicial('800.00');
  await apertura([
    ['puente', 'debe', '15800.00'],
    ['capital', 'haber', '15800.00'],
  ]);
  // Inscrito como pequeño contribuyente: la venta sin factura dice por qué no la lleva.
  await bien(
    e.dueno.post(
      `/api/${P}/ventas`,
      ventaDe(e, {
        ...{ cajaId: e.cajaDirectaId, motivoDeControl: 'pendiente_de_fel' },
        lineas: [{ productoId: e.productos.corte, cantidad: '20' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '1000.00' }],
      }),
    ),
  );
  const [concepto] = await bien(e.dueno.get(`/api/${P}/salidas-de-valores/conceptos`));
  const salida = { entregadoA: 'Ana', motivo: 'Se necesitaba' };
  await bien(
    e.dueno.post(`/api/${P}/salidas-de-valores`, {
      ...{ ...salida, efectivo: '150.00', destino: 'gasto' },
      ...{ conceptoId: concepto.id, tipoDeComprobante: 'ninguno' },
    }),
  );
  await bien(e.dueno.post(`/api/${P}/salidas-de-valores`, { ...salida, efectivo: '300.00', destino: 'dueno' }));
});

afterAll(() => {
  vi.useRealTimers();
});

describe('el efectivo contado al iniciar la contabilidad', () => {
  it('lleva la fecha de inicio y su glosa; el contado mal no deja nada', async () => {
    const partidas = await consultar<{ fecha: string; glosa: string; estado: string }>(
      `select p.fecha::text, p.glosa, p.estado from contabilidad.partidas p
        where p.empresa_id = $1 and p.origen_modulo = 'cuentas-por-cobrar.ajustes-de-conteo' order by p.estado`,
      [e.cuenta.empresaId],
    );

    expect(partidas.map(({ fecha, estado }) => [fecha, estado])).toEqual([
      [INICIO, 'anulada'],
      [INICIO, 'contabilizada'],
    ]);
    expect(partidas[1]!.glosa).toContain('Efectivo contado al iniciar la contabilidad');
    expect(await saldoDeLaCuenta(cuentas.puente)).toBe(0);
  });

  it('no aparece como diferencia en la puente al revisar el cierre de la carga', async () => {
    const revision = await bien(e.dueno.get(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/revision-de-cierre`));
    const contabilidad = revision.modulos.find(
      (m: { nombreDelModulo: string }) => m.nombreDelModulo === 'Contabilidad',
    );
    const vista = await bien(e.dueno.get(`/api/contabilidad/inicio/vista-previa-de-aperturas?fecha=${INICIO}`));

    expect(await saldoDeLaCuenta(cuentas.puente)).toBe(0);
    expect(contabilidad.hallazgos.map((h: { codigo: string }) => h.codigo)).not.toContain(
      'puente_de_apertura_no_cuadra',
    );
    expect(contabilidad.cifras).toContainEqual(
      expect.objectContaining({ clave: 'efectivo_contado_al_iniciar', valor: '800.00' }),
    );
    expect(vista.puente).toMatchObject({ efectivoContado: '800.00', diferencia: '0.00' });
  });

  it('está en el inventario inicial y en el capital', async () => {
    const libro = await estado('libro-de-inventarios', 'ejercicio=2026');

    expect(libro.inventarioInicial.grupos.map((g: { total: string }) => g.total)).toEqual([
      '17800.00',
      '2000.00',
      '15800.00',
    ]);
  });

  it('es efectivo al inicio del flujo y no un financiamiento del mes', async () => {
    const flujo = await estado('flujo-de-efectivo', 'desde=2026-12-01&hasta=2026-12-31');

    expect(flujo).toMatchObject({
      efectivoAlInicio: { actual: '12800.00' },
      operacion: { actual: '850.00' },
      financiamiento: { actual: '-300.00' },
      efectivoAlFinal: { actual: '13350.00' },
      cuadra: true,
    });
  });

  it('anulado y vuelto a contar en el mes siguiente, con el del conteo abierto, ese mes no cambia', async () => {
    await viajarA('2027-01-05', [e.dueno]);
    await bien(e.dueno.post(`/api/${P}/ajustes-de-conteo/${contadoBien}/anular`, { motivo: 'Se contó mal' }));
    await contarSaldoInicial('1350.00');

    for (const corte of ['2026-12-31', '2027-01-05']) {
      const cuadraturas = await bien(e.dueno.get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));
      expect(cuadraturas.diferencias, corte).toEqual([]);
    }
  });

  it('el mes se cierra y su cuadratura no tiene diferencias', async () => {
    const cierre = await cerrarMes(e.dueno, 12);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    const cuadraturas = await bien(e.dueno.get('/api/contabilidad/reportes/cuadraturas?corte=2026-12-31'));
    expect(cuadraturas.diferencias).toEqual([]);
    expect(await saldoDeLaCuenta(cuentas.guardado)).toBe(135_000);
  });
});
