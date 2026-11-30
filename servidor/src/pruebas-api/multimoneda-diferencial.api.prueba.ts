/** MM-D1: el reporte «Diferencial cambiario» y la lista «por revisar», con módulos que responden por el mediador (dobles). */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import type {
  OperacionConTipoPorRevisar,
  PartidaEnMonedaExtranjera,
} from '../modulos/core/contratos/multimoneda.contratos.js';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const RUTA = '/api/multimoneda/diferencial';
const MES = '?mes=2026-05';
let con: CuentaDePrueba;
let sin: CuentaDePrueba;
let propietario: pg.Client;
let regimen: { regimenIva: string; regimenIsr: string | null } | null = {
  regimenIva: 'general',
  regimenIsr: 'utilidades',
};

const partidaDeCuentaPorPagar: PartidaEnMonedaExtranjera = {
  modulo: 'terceros',
  recurso: 'cuentas-por-pagar.documentos',
  registroId: 'doc-1',
  descripcion: 'Factura 1 del proveedor',
  ruta: '/cuentas-por-pagar/documentos/doc-1',
  moneda: 'USD',
  monetaria: true,
  naturaleza: 'cuenta_por_pagar',
  sentido: 'pasivo',
  forma: 'partida',
  fechaDeOrigen: '2026-04-10',
  valorOriginalEnQuetzalesCentavos: 770000,
  montoOriginalCentavos: 100000,
  saldoAlInicioCentavos: 100000,
  saldoAlFinalCentavos: 60000,
  liquidaciones: [{ fecha: '2026-05-15', montoCentavos: 40000, enQuetzalesCentavos: 312000, clase: 'pago' }],
};

const conversion: PartidaEnMonedaExtranjera = {
  ...partidaDeCuentaPorPagar,
  recurso: 'bancos.transferencias',
  registroId: 'conv-1',
  descripcion: 'Conversión de USD a GTQ',
  ruta: null,
  naturaleza: 'conversion',
  sentido: 'activo',
  forma: 'realizado',
  saldoAlInicioCentavos: 0,
  saldoAlFinalCentavos: 0,
  diferencialCentavos: 1500,
  liquidaciones: [],
};

const operaciones: OperacionConTipoPorRevisar[] = [
  operacion('p-1', { fecha: '2026-05-16', fechaDelTipo: '2026-05-16', tipo: '7.7' }),
  operacion('p-2', { fecha: '2026-05-17', fechaDelTipo: '2026-05-17', tipo: '7.75' }),
  operacion('p-3', { fecha: '2026-05-31', fechaDelTipo: '2026-05-28', tipo: '7.8' }),
];

function operacion(
  id: string,
  { fecha, fechaDelTipo, tipo }: { fecha: string; fechaDelTipo: string; tipo: string },
): OperacionConTipoPorRevisar {
  return {
    modulo: 'terceros',
    recurso: 'cuentas-por-pagar.pagos',
    registroId: id,
    descripcion: `Pago ${id}`,
    ruta: null,
    moneda: 'USD',
    fecha,
    fechaDelTipoDeCambio: fechaDelTipo,
    tipoDeCambio: tipo,
    montoEnMonedaCentavos: 10000,
    montoEnQuetzalesCentavos: Math.round(Number(tipo) * 10000),
  };
}

async function limpiar(): Promise<void> {
  await propietario.query(
    `delete from core.tipos_de_cambio where moneda = 'USD' and fecha between '2026-04-30' and '2026-05-31'`,
  );
}

beforeAll(async () => {
  con = await darDeAltaCuenta(entorno, {
    nombre: 'Diferencial',
    usuario: 'mmdifcon',
    modulos: ['multimoneda', 'terceros'],
  });
  sin = await darDeAltaCuenta(entorno, { nombre: 'Sin diferencial', usuario: 'mmdifsin' });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: con.empresaId });
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
  await limpiar();
  for (const [fecha, referencia] of [
    ['2026-04-30', '7.70'],
    ['2026-05-16', '7.75'],
    ['2026-05-31', '7.80'],
  ] as const)
    await entorno.soporte.post('/api/tipos-de-cambio', {
      moneda: 'USD',
      fecha,
      referencia,
      motivo: 'Prueba del diferencial',
    });
  mediador.responder('terceros', 'multimoneda.partidas_en_moneda_extranjera', async () => ({
    partidas: [partidaDeCuentaPorPagar, conversion],
  }));
  mediador.responder('terceros', 'multimoneda.operaciones_con_tipo_por_revisar', async () => ({ operaciones }));
  mediador.retirarManejadoresDe('libro-de-compras');
  mediador.atender('terceros', 'libro-de-compras.regimen_en_la_fecha', async () => regimen);
});

afterAll(async () => {
  await limpiar();
  await propietario.end();
});

describe('GET /api/multimoneda/diferencial', () => {
  it('calcula el mes con el método acumulativo y suma lo que responden los módulos', async () => {
    const respuesta = await con.propietario.get(`${RUTA}${MES}`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({
      mes: '2026-05',
      desde: '2026-05-01',
      hasta: '2026-05-31',
      metodo: 'acumulativo',
      fuente: 'Banco de Guatemala',
      tiposDeCierre: [{ moneda: 'USD', fecha: '2026-05-31', fechaDelTipo: '2026-05-31', referencia: '7.8' }],
      totales: {
        realizadoCentavos: -4000 + 1500,
        noRealizadoCentavos: -6000,
        gananciasCentavos: 1500,
        perdidasCentavos: -10000,
        resultadoCentavos: -8500,
      },
    });
    expect(respuesta.cuerpo.filas).toEqual([
      expect.objectContaining({
        registroId: 'doc-1',
        baseEnQuetzalesCentavos: 770000,
        realizadoCentavos: -4000,
        noRealizadoCentavos: -6000,
        tipoDeCierre: '7.8',
        sugerenciaDelRealizado: expect.objectContaining({ trato: 'deducible' }),
      }),
      expect.objectContaining({ registroId: 'conv-1', realizadoCentavos: 1500, tipoDeCierre: null }),
    ]);
    expect(respuesta.cuerpo.filas[1].sugerenciaDelRealizado.trato).toBe('renta_bruta');
    expect(respuesta.cuerpo.leyendaFiscal).toContain('la decide su contador');
  });

  it('sin régimen conocido no sugiere nada y lo avisa', async () => {
    regimen = null;

    const respuesta = await con.propietario.get(`${RUTA}${MES}`);

    regimen = { regimenIva: 'general', regimenIsr: 'utilidades' };
    expect(respuesta.cuerpo.filas[0].sugerenciaDelRealizado.trato).toBe('sin_regimen');
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('régimen');
  });

  it('filtra por moneda y rechaza un mes mal escrito', async () => {
    const otra = await con.propietario.get(`${RUTA}${MES}&moneda=EUR`);
    const mala = await con.propietario.get(`${RUTA}?mes=2026-13`);

    expect(otra.cuerpo.filas).toEqual([]);
    expect(mala.estado).toBe(400);
  });

  it('avisa con un código propio si falta el tipo de cierre', async () => {
    const respuesta = await con.propietario.get(`${RUTA}?mes=2026-09`);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_cierre_faltante');
  });

  it('exporta a Excel las filas y deja la leyenda fiscal en las notas', async () => {
    const respuesta = await con.propietario.get(`${RUTA}/exportar${MES}`);

    const filas = await filasDeExcel(respuesta.cuerpo as Buffer);
    const notas = (await filasDeExcel(respuesta.cuerpo as Buffer, 1)).map((fila) => String(fila[0]));
    expect(respuesta.estado).toBe(200);
    expect(filas).toHaveLength(3);
    expect(filas[0]).toEqual(expect.arrayContaining(['Partida', 'Realizado (Q)', 'No realizado (Q)']));
    expect(notas).toContain('Sugerencia para la conciliación del ISR; la decide su contador.');
  });
});

describe('GET /api/multimoneda/diferencial/por-revisar', () => {
  it('lista las operaciones con tipo anterior o distinto del vigente, con la diferencia en quetzales', async () => {
    const respuesta = await con.propietario.get(`${RUTA}/por-revisar?desde=2026-05-01&hasta=2026-05-31`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.operaciones).toEqual([
      expect.objectContaining({
        registroId: 'p-1',
        motivos: ['tipo_distinto_del_vigente'],
        tipoVigente: '7.75',
        diferenciaEnQuetzalesCentavos: 500,
      }),
      expect.objectContaining({ registroId: 'p-3', motivos: ['tipo_anterior'], diferenciaEnQuetzalesCentavos: 0 }),
    ]);
  });
});

describe('permisos y módulo', () => {
  it('pide el permiso de ver y, aparte, el de exportar', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, con, {
      nombres: 'Solo',
      apellidos: 'Ver diferencial',
      permisos: ['multimoneda.diferencial.ver'],
    });
    const soloExportar = await crearUsuarioConPermisos(entorno, con, {
      nombres: 'Exportador',
      apellidos: 'Diferencial',
      permisos: ['multimoneda.diferencial.exportar'],
    });

    expect((await soloVer.get(`${RUTA}${MES}`)).estado).toBe(200);
    expect((await soloVer.get(`${RUTA}/exportar${MES}`)).estado).toBe(403);
    expect((await soloExportar.get(`${RUTA}${MES}`)).estado).toBe(403);
    expect((await soloExportar.get(`${RUTA}/exportar${MES}`)).estado).toBe(200);
  });

  it('una cuenta sin el módulo no ve ni el reporte ni la lista', async () => {
    expect((await sin.propietario.get(`${RUTA}${MES}`)).estado).toBe(403);
    expect((await sin.propietario.get(`${RUTA}/por-revisar?desde=2026-05-01&hasta=2026-05-31`)).estado).toBe(403);
  });
});
