/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de la revisión): la rentabilidad quita el IVA según el régimen de la
 * venta, resta las devoluciones, se parte por parcela y respeta lo que el usuario ve; los rendimientos se abren por
 * parcela y las ventas, las salidas y los cierres de otra localidad no se cuelan.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { leerReporte, RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let propietario: ClienteApi;

const reporte = (clave: string, cliente: ClienteApi = propietario) => leerReporte(clave, cliente);

/** Cambia el régimen copiado en la venta, la clase fiscal de su línea y su total (el precio lleva el IVA incluido). */
async function fijarVenta(cambios: { regimen: string | null; claseFiscal?: string; total?: string }): Promise<void> {
  const { regimen, claseFiscal = 'gravada', total = '50.00' } = cambios;
  await comoPropietario(
    'update cuentas_por_cobrar.lineas_de_venta set clase_fiscal = $2, precio_unitario = $3, total = $3 where venta_id = $1',
    [x.ventaId, claseFiscal, total],
  );
  await comoPropietario(
    'update cuentas_por_cobrar.ventas set regimen_iva = $2, subtotal = $3, total = $3 where id = $1',
    [x.ventaId, regimen, total],
  );
}

const filaDelCiclo = async () => (await reporte('rentabilidad')).filas.find((f) => f.ciclo === 'LOT-CIC')!;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Rentabilidad de lotes');
  propietario = x.propietario;
});

describe('ingresos sin IVA según el régimen de la venta', () => {
  it('en el régimen general, Q112 con IVA en una línea gravada dan Q100 de ingreso', async () => {
    await fijarVenta({ regimen: 'general', total: '112.00' });

    expect(await filaDelCiclo()).toMatchObject({ ingresos: '100.00', costoVendido: '8.00', margen: '92.00' });
  });

  it('el pequeño contribuyente y el contribuyente agropecuario cuentan el total: Q112', async () => {
    for (const regimen of [
      'pequeno_contribuyente',
      'pequeno_contribuyente_electronico',
      'contribuyente_agropecuario',
    ]) {
      await fijarVenta({ regimen, total: '112.00' });

      expect(await filaDelCiclo(), regimen).toMatchObject({ ingresos: '112.00', margen: '104.00' });
    }
  });

  it('una venta sin régimen copiado cuenta el total', async () => {
    await fijarVenta({ regimen: null, total: '112.00' });

    expect(await filaDelCiclo()).toMatchObject({ ingresos: '112.00' });
  });

  it('una línea exenta del régimen general cuenta el total', async () => {
    await fijarVenta({ regimen: 'general', claseFiscal: 'exenta', total: '112.00' });

    expect(await filaDelCiclo()).toMatchObject({ ingresos: '112.00' });
  });

  it('una venta anulada queda fuera del ingreso y del costo', async () => {
    await fijarVenta({ regimen: null });
    await comoPropietario(
      "update cuentas_por_cobrar.ventas set estado = 'anulada', anulado_en = now(), fecha_de_anulacion = fecha, anulado_por = creado_por, motivo_de_anulacion = 'Prueba' where id = $1",
      [x.ventaId],
    );

    expect(await filaDelCiclo()).toMatchObject({ ingresos: '0.00', costoVendido: '0.00' });
    await comoPropietario(
      "update cuentas_por_cobrar.ventas set estado = 'vigente', anulado_en = null, fecha_de_anulacion = null, anulado_por = null, motivo_de_anulacion = null where id = $1",
      [x.ventaId],
    );
  });

  it('un pedido de un mes entregado al siguiente cuenta el día de la entrega', async () => {
    const fechar = (fecha: string, entrega: string) =>
      comoPropietario('update cuentas_por_cobrar.ventas set fecha = $2, fecha_de_entrega = $3 where id = $1', [
        x.ventaId,
        fecha,
        entrega,
      ]);
    const [antes] = await comoPropietario<{ fecha: string; entrega: string }>(
      'select fecha::text, fecha_de_entrega::text entrega from cuentas_por_cobrar.ventas where id = $1',
      [x.ventaId],
    );
    await fijarVenta({ regimen: null });
    await fechar('2026-09-15', '2026-10-05');
    const ingresosDe = async (desde: string, hasta: string) => {
      const respuesta = await propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?desde=${desde}&hasta=${hasta}`);
      return (respuesta.cuerpo as ReporteLeido).filas.find((f) => f.ciclo === 'LOT-CIC')?.ingresos ?? '0.00';
    };

    const delPedido = await ingresosDe('2026-09-01', '2026-09-30');
    const deLaEntrega = await ingresosDe('2026-10-01', '2026-10-31');

    await fechar(antes!.fecha, antes!.entrega);
    expect({ delPedido, deLaEntrega }).toEqual({ delPedido: '0.00', deLaEntrega: '50.00' });
  });

  it('explica la regla y deja pendientes las notas de crédito', async () => {
    const notas = (await reporte('rentabilidad')).notas.join(' ');

    expect(notas).toContain('sin IVA');
    expect(notas).toContain('devoluciones de venta');
    expect(notas).toContain('todavía no se restan');
    expect(notas).not.toContain('sin IVA descontado de la línea');
  });
});

describe('por parcela y por rendimiento', () => {
  beforeAll(async () => {
    await fijarVenta({ regimen: null });
    const sinParcela = await propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId: x.cicloId, fecha: '2026-09-25', bodegaId: x.bodegaId },
      renglones: [{ articuloId: x.maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
    });
    expect(sinParcela.estado, JSON.stringify(sinParcela.cuerpo)).toBe(201);
    const directa = await propietario.post('/api/cultivos/aplicaciones', {
      ...{ cicloId: x.cicloId, fecha: '2026-06-10', bodegaId: x.bodegaId, parcelaId: x.parcelas.segunda },
      rubroId: x.rubroId,
      renglones: [{ articuloId: x.insumoId, cantidad: '5' }],
    });
    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBe(201);
  });

  it('la rentabilidad por parcela reparte con los pesos del ingreso el costo de lo vendido y lo marca', async () => {
    const reportado = await reporte('rentabilidad');
    const porParcela = reportado.secciones.find((s) => s.clave === 'por-parcela')!;

    expect(porParcela.filas).toEqual([
      expect.objectContaining({
        ...{ ciclo: 'LOT-CIC', parcela: 'PL-1', superficie: '0.5000', ingresos: '37.50' },
        ...{ costoVendido: '3.00', margen: '34.50', costoDirecto: '0.00', costoRepartido: '10.00' },
        ...{ costoAcumulado: '10.00', cosechado: '50.0000', costoPorUnidad: null },
        marca: expect.stringMatching(
          /^Costo provisional; Ingreso repartido por superficie; Costo repartido por superficie; Parte de la cosecha sin parcela \(50 de 100 .+\)$/,
        ),
      }),
      expect.objectContaining({
        ...{ ciclo: 'LOT-CIC', parcela: 'PL-2', ingresos: '12.50', costoVendido: '1.00', margen: '11.50' },
        ...{ costoDirecto: '10.00', costoRepartido: '10.00', costoAcumulado: '20.00', cosechado: '0.0000' },
        ...{ costoPorUnidad: null, marca: expect.stringContaining('Cosecha sin parcela (50 de 100 ') },
      }),
      expect.objectContaining({ parcela: 'Sin parcela', cosechado: '50.0000', margen: null, costoPorUnidad: null }),
    ]);
    expect(porParcela.subtotales?.filas).toEqual([
      expect.objectContaining({
        ...{ ciclo: 'LOT-CIC', parcela: 'Subtotal del ciclo', ingresos: '50.00', costoVendido: '4.00' },
        ...{
          margen: reportado.filas[0]!.margen,
          costoAcumulado: '30.00',
          superficie: null,
          cosechado: '100.0000',
          costoPorUnidad: '0.30',
        },
      }),
    ]);
    const margenes = porParcela.filas.reduce((suma, fila) => suma + Number(fila.margen ?? 0), 0);
    expect(margenes).toBeCloseTo(Number(reportado.filas[0]!.margen), 2);
    expect(porParcela.notas.join(' ')).toContain('Información de gestión: compara el costo de cada parcela');
  });

  it('los rendimientos se abren por parcela y lo cosechado sin parcela sale en «Sin parcela», sin repartir', async () => {
    const rendimientos = await reporte('rendimientos');

    expect(rendimientos.filas).toEqual([
      expect.objectContaining({ ciclo: 'LOT-CIC', superficie: '1.0000', cosechado: '100.0000', rendimiento: '100.00' }),
    ]);
    const porParcela = rendimientos.secciones.find((s) => s.clave === 'por-parcela')!;
    expect(porParcela.filas).toEqual([
      expect.objectContaining({ parcela: 'PL-1', superficie: '0.5000', cosechado: '50.0000', rendimiento: null }),
      expect.objectContaining({ parcela: 'PL-2', superficie: '0.5000', cosechado: '0.0000', rendimiento: null }),
      expect.objectContaining({ parcela: 'Sin parcela', superficie: null, cosechado: '50.0000', rendimiento: null }),
    ]);
  });

  it('una cosecha con una parcela que no es del ciclo se rechaza', async () => {
    const ajena = await propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId: x.cicloId, fecha: '2026-09-26', bodegaId: x.bodegaId, parcelaId: crypto.randomUUID() },
      renglones: [{ articuloId: x.maizId, cantidad: '1', metodoDeMedicion: 'bascula' }],
    });

    expect(ajena.estado).toBe(400);
    expect(ajena.cuerpo.error.codigo).toBe('cosecha_invalida');
  });
});

describe('lo que el usuario no ve no se cuela', () => {
  let sinCaja: ClienteApi;
  let deOtraLocalidad: ClienteApi;
  let usuarioId = '';

  beforeAll(async () => {
    const permisos = ['cultivos.reportes.ver', 'cultivos.costos.ver', 'cuentas-por-cobrar.ventas.ver'];
    sinCaja = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
      nombres: 'Sincaja',
      apellidos: 'Lotes',
      permisos,
    });
    deOtraLocalidad = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
      ...{ nombres: 'Otralocalidad', apellidos: 'Lotes' },
      permisos,
    });
    usuarioId = (await deOtraLocalidad.get('/api/sesion')).cuerpo.usuario.id as string;
    const sinCajaId = (await sinCaja.get('/api/sesion')).cuerpo.usuario.id as string;
    const accesos = async (id: string, localidadIds: string[], cajaIds: string[]) => {
      const respuestas = [
        await propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds }),
        await propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [x.bodegaId] }),
        await propietario.put(`/api/cuentas-por-cobrar/cajas/accesos/${id}`, { cajaIds }),
      ];
      expect(respuestas.map((r) => r.estado)).toEqual([200, 200, 200]);
    };
    await accesos(sinCajaId, [x.siembras.localidadId], []);
    await accesos(usuarioId, [await crearLocalidadDePrueba(propietario, 'LOT-2')], [x.ventas.cajaId]);
  });

  it('quien no ve la caja de la venta no suma sus ingresos, solo recibe el aviso (CU-P26 = a)', async () => {
    const visto = await reporte('rentabilidad', sinCaja);

    expect(visto.filas).toEqual([expect.objectContaining({ ciclo: 'LOT-CIC', ingresos: '0.00', margen: '0.00' })]);
    expect(visto.notas).toContain('Solo incluye las ventas de las cajas que usted ve.');
    expect((await filaDelCiclo()).ingresos).toBe('50.00');
  });

  it('con las bodegas y la caja a la vista, otra localidad no deja pasar ventas, salidas ni existencias', async () => {
    const gasto = await salida(
      propietario,
      { referencias: x.referencias },
      {
        ...{ bodegaId: x.bodegaId, fecha: '2026-10-10' },
        renglones: [{ articuloId: x.maizId, cantidad: '5', loteId: x.loteId }],
      },
    );
    expect(gasto.estado, JSON.stringify(gasto.cuerpo)).toBe(201);
    const claves = ['rentabilidad', 'balance-de-produccion', 'salidas-de-cosecha-sin-documento', 'rendimientos'];

    for (const clave of claves) {
      const visto = await reporte(clave, deOtraLocalidad);
      expect(visto.filas, clave).toEqual([]);
      expect(
        visto.secciones.flatMap((s) => s.filas),
        clave,
      ).toEqual([]);
    }
  });

  it('el mismo usuario, con la localidad del ciclo a la vista, sí ve esas filas: el filtro es por localidad', async () => {
    const localidades = [x.siembras.localidadId];
    await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: localidades });

    const salidas = await reporte('salidas-de-cosecha-sin-documento', deOtraLocalidad);
    const rentabilidad = await reporte('rentabilidad', deOtraLocalidad);

    expect(salidas.filas).toEqual([expect.objectContaining({ clase: 'salida_por_consumo', cantidad: '5.0000' })]);
    expect(salidas.secciones.find((s) => s.clave === 'ventas-de-control')!.filas).toHaveLength(1);
    expect(rentabilidad.filas).toEqual([expect.objectContaining({ ciclo: 'LOT-CIC', ingresos: '50.00' })]);
  });
});

describe('devoluciones de venta', () => {
  it('restan ingreso y costo en la fecha de la devolución y la rentabilidad cuadra con el balance de producción', async () => {
    const devuelta = await mediador.enviar(x.operador, 'inventarios.registrar_devolucion_de_venta', {
      origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
      fecha: '2026-10-20',
      renglones: [{ movimientoDeSalidaId: x.salida.movimientoId, cantidad: '5' }],
    });
    expect(devuelta.documentoId).toBeTruthy();

    expect(await filaDelCiclo()).toMatchObject({ ingresos: '37.50', costoVendido: '3.00', margen: '34.50' });
    const balance = (await reporte('balance-de-produccion')).filas[0]!;
    expect(balance).toMatchObject({ vendido: '15.0000', diferencia: '0.0000' });
  });

  it('una devolución fuera del período no resta de él, y la venta sí cuenta', async () => {
    // El ingreso y el costo entran con la fecha de la salida (2026-10-05); las devoluciones son del 10 y del 20.
    const pedido = await propietario.get('/api/cultivos/reportes/rentabilidad?desde=2026-10-01&hasta=2026-10-09');

    expect(pedido.cuerpo.filas[0]).toMatchObject({ ingresos: '50.00', costoVendido: '4.00' });
  });
});
