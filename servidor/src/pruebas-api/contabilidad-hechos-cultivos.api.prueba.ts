/**
 * Cultivos llega a Contabilidad (CU-CT-a, §9.3): los jornales de una labor van a «en proceso» contra tres pasivos
 * distintos (los jornales, las prestaciones y las cuotas patronales), anular la labor deja la partida contraria, y la
 * pérdida sin acta usa su propia llave (que la empresa puede enlazar a otra cuenta).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearImagenPng } from './soporte/imagenes.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let tipoDeLaborId = '';
let contador = 0;
const cuentas = {} as Record<'enProceso' | 'jornales' | 'prestaciones' | 'cuotas' | 'perdidas' | 'sinActa', string>;

const configurar = async (variable: string, valor: number) => {
  const r = await entorno.soporte.put(`/api/configuracion/cultivos.jornales.${variable}`, { nivel: 'empresa', valor });
  expect(r.estado, JSON.stringify(r.cuerpo)).toBe(204);
};

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

async function nuevoCiclo(): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `HC-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `HC-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return { cicloId: creado.cuerpo.id as string, parcelaId };
}

const registrarLabor = async (cicloId: string) => {
  const creada = await propietario.post('/api/cultivos/labores', {
    ...{ cicloId, fecha: '2026-05-10', tipoDeLaborId, jornales: '4' },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo as { id: string };
};

async function prepararContabilidad(): Promise<void> {
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await propietario.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Activo', ...raiz, tipo: 'balance' });
  await propietario.post('/api/contabilidad/cuentas', { codigo: '2', nombre: 'Gastos', ...raiz, tipo: 'resultados' });
  const detalle = (codigo: string, nombre: string, resultados = false) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados });
  cuentas.enProceso = await detalle('1.1', 'Activos biológicos corrientes');
  cuentas.jornales = await detalle('1.2', 'Jornales por pagar');
  cuentas.prestaciones = await detalle('1.3', 'Prestaciones por pagar');
  cuentas.cuotas = await detalle('1.4', 'Cuotas patronales por pagar');
  cuentas.perdidas = await detalle('2.1', 'Pérdidas agrícolas', true);
  cuentas.sinActa = await detalle('2.2', 'Pérdidas no deducibles', true);
  await enlazar('cultivos_en_proceso', null, cuentas.enProceso);
  await enlazar('jornales_por_pagar', null, cuentas.jornales);
  await enlazar('prestaciones_por_pagar', null, cuentas.prestaciones);
  await enlazar('cuotas_patronales_por_pagar', null, cuentas.cuotas);
  await enlazar('perdidas_agricolas', null, cuentas.perdidas);
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariohechoscultivos', ['contabilidad']);
  propietario = escenario.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  await configurar('tarifa_diaria', 100);
  await configurar('bonificacion_diaria', 8.22);
  await configurar('factor_de_prestaciones', 30.55);
  await configurar('factor_de_cuotas_patronales', 12.67);
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Mano de obra', orden: 1, activo: true });
  const tipo = await propietario.post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo', rubroId: rubro.cuerpo.id, aplicaInsumos: false, esCosecha: false },
    ...{ esTransformacion: false, activo: true },
  });
  tipoDeLaborId = tipo.cuerpo.id as string;
  await prepararContabilidad();
});

describe('los jornales de una labor', () => {
  it('van a en proceso contra los jornales, las prestaciones y las cuotas, y anular la labor los deshace', async () => {
    const { cicloId } = await nuevoCiclo();
    const antes = await Promise.all(Object.values(cuentas).map(saldoDeLaCuenta));

    const labor = await registrarLabor(cicloId);

    const [evento] = await comoPropietario<{ datos: { montoCentavos: number; jornalesSinIgssCentavos: number } }>(
      `select datos from core.registro_de_eventos where nombre = 'cultivos.jornales_devengados' and datos->>'laborId' = $1`,
      [labor.id],
    );
    expect(evento!.datos).toMatchObject({ montoCentavos: 40_000, jornalesSinIgssCentavos: 40_000 });
    expect(await saldoDeLaCuenta(cuentas.jornales)).toBe(antes[1]! - 40_000);
    const prestaciones = antes[2]! - (await saldoDeLaCuenta(cuentas.prestaciones));
    expect(prestaciones).toBeGreaterThan(0);
    expect(await saldoDeLaCuenta(cuentas.cuotas)).toBe(antes[3]!);
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(antes[0]! + 40_000 + prestaciones);

    const anulada = await propietario.post(`/api/cultivos/labores/${labor.id}/anular`, {
      motivo: 'Se anotó dos veces',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await Promise.all(Object.values(cuentas).map(saldoDeLaCuenta))).toEqual(antes);
  });
});

describe('las pérdidas agrícolas', () => {
  const perder = async (soporte: string) => {
    const { cicloId, parcelaId } = await nuevoCiclo();
    await registrarLabor(cicloId);
    const perdida = await propietario.post('/api/cultivos/perdidas', {
      ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', soporte, porcentaje: '50' },
      parcelas: [{ parcelaId, superficieM2: '1000' }],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
    return perdida.cuerpo as { id: string; monto: string };
  };

  it('con acta y sin acta van a la misma cuenta mientras la empresa no enlace la llave sin_acta', async () => {
    const antes = await saldoDeLaCuenta(cuentas.perdidas);

    const conActa = await perder('acta_notarial');
    const sinActa = await perder('ninguno');

    const pesos = Math.round((Number(conActa.monto) + Number(sinActa.monto)) * 100);
    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(antes + pesos);
  });

  it('con la llave sin_acta enlazada a otra cuenta, la pérdida sin acta va a esa cuenta y la con acta no', async () => {
    const llaves = (await propietario.get('/api/contabilidad/enlaces/llaves/perdidas_agricolas')).cuerpo as {
      llave: string;
    }[];
    expect(llaves.map(({ llave }) => llave)).toEqual(['con_acta', 'sin_acta']);
    await enlazar('perdidas_agricolas', 'sin_acta', cuentas.sinActa);
    const generales = await saldoDeLaCuenta(cuentas.perdidas);

    const sinActa = await perder('informe_tecnico');
    const conActa = await perder('denuncia');

    expect(await saldoDeLaCuenta(cuentas.sinActa)).toBe(Math.round(Number(sinActa.monto) * 100));
    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(generales + Math.round(Number(conActa.monto) * 100));
  });

  it('al adjuntar después el acta, el gasto pasa de la cuenta sin acta a la de con acta, y anular deshace las dos', async () => {
    await enlazar('perdidas_agricolas', 'sin_acta', cuentas.sinActa);
    const antes = await Promise.all([cuentas.perdidas, cuentas.sinActa].map(saldoDeLaCuenta));
    const perdida = await perder('ninguno');
    const pesos = Math.round(Number(perdida.monto) * 100);

    const subida = await propietario.subirImagen(
      'POST',
      `/api/cultivos/perdidas/${perdida.id}/acta-posterior?soporte=acta_notarial`,
      await crearImagenPng(40, 40),
    );

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.perdidas)).toBe(antes[0]! + pesos);
    expect(await saldoDeLaCuenta(cuentas.sinActa)).toBe(antes[1]);
    const anulada = await propietario.post(`/api/cultivos/perdidas/${perdida.id}/anular`, { motivo: 'error' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await Promise.all([cuentas.perdidas, cuentas.sinActa].map(saldoDeLaCuenta))).toEqual(antes);
  });

  it('el acta de una pérdida de un año anterior no mueve cuentas y sale en el cierre', async () => {
    await enlazar('perdidas_agricolas', 'sin_acta', cuentas.sinActa);
    const perdida = await perder('ninguno');
    // La partida se queda en el ejercicio abierto; la pérdida es de diciembre del año anterior.
    await comoPropietario("update cultivos.perdidas set fecha = '2025-12-31' where id = $1", [perdida.id]);
    const antes = await Promise.all([cuentas.perdidas, cuentas.sinActa].map(saldoDeLaCuenta));

    const subida = await propietario.subirImagen(
      'POST',
      `/api/cultivos/perdidas/${perdida.id}/acta-posterior?soporte=acta_notarial`,
      await crearImagenPng(40, 40),
    );

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(await Promise.all([cuentas.perdidas, cuentas.sinActa].map(saldoDeLaCuenta))).toEqual(antes);
    const [hecho] = await comoPropietario<{ aviso_codigo: string; fecha_del_hecho: string }>(
      `select h.aviso_codigo, to_char(h.fecha_del_hecho, 'YYYY-MM') as fecha_del_hecho from contabilidad.hechos h
       join core.registro_de_eventos e on e.id = h.evento_id
       where e.nombre = 'cultivos.perdida_reclasificada' and e.datos->>'perdidaId' = $1`,
      [perdida.id],
    );
    expect(hecho!.aviso_codigo).toBe('soporte_de_ejercicio_anterior');
    const [anio, mes] = hecho!.fecha_del_hecho.split('-').map(Number);
    const revision = await propietario.get(`${deMes(mes!, anio!)}/revision`);
    expect(revision.cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'soportes_de_ejercicio_anterior', nivel: 'aviso' }),
    );
  });
});
