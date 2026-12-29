/**
 * CT-ORI-h3: las pruebas de CU-9d. Una labor de Q800.00 anterior al inicio de la empresa que la apertura traía: anulada
 * antes de armar no lleva partida; anulada después, la contraria con la fecha de la anulación; y al armar otra vez, esa
 * partida se anula. El mes intermedio muestra la diferencia explicada. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
  partidasDelOrigen,
  saldoDeLaCuenta,
} from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
const INICIO = '2026-02-01';
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
const cuentas = {} as Record<'enProceso' | 'jornales' | 'puente' | 'transitoria', string>;
const labores: string[] = [];

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

async function registrarLabores(): Promise<void> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: 'LA-1', uso: 'cultivo_anual' });
  const ciclo = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'LA-1' }));
  exigir(ciclo, 201);
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Mano de obra', orden: 1, activo: true });
  const tipo = await propietario.post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo', rubroId: rubro.cuerpo.id, aplicaInsumos: false, esCosecha: false },
    ...{ esTransformacion: false, activo: true },
  });
  // La tercera se queda: es el saldo que Cultivos sigue informando.
  for (let vez = 0; vez < 3; vez += 1) {
    const labor = await propietario.post('/api/cultivos/labores', {
      ...{ cicloId: ciclo.cuerpo.id, fecha: '2026-01-10', tipoDeLaborId: tipo.cuerpo.id, jornales: '8' },
    });
    exigir(labor, 201);
    labores.push(labor.cuerpo.id as string);
  }
}

async function prepararCuentas(): Promise<void> {
  const mayor = { codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  exigir(await propietario.post('/api/contabilidad/cuentas', mayor), 201);
  const nombres = { enProceso: 'En proceso', jornales: 'Jornales', puente: 'Puente', transitoria: 'Por regularizar' };
  const roles = {
    enProceso: 'cultivos_en_proceso',
    jornales: 'jornales_por_pagar',
    puente: 'puente_de_apertura',
    transitoria: 'apertura_por_regularizar',
  };
  for (const [indice, clave] of (Object.keys(nombres) as (keyof typeof nombres)[]).entries()) {
    cuentas[clave] = await crearCuentaDeDetalle(propietario, { codigo: `1.${indice + 1}`, nombre: nombres[clave] });
    exigir(
      await propietario.put(`/api/contabilidad/enlaces/${roles[clave]}`, { llave: null, cuentaId: cuentas[clave] }),
    );
  }
}

const anular = async (laborId: string) =>
  exigir(await propietario.post(`/api/cultivos/labores/${laborId}/anular`, { motivo: 'No se hizo' }));

const carga = async (accion: 'cerrar' | 'reabrir') =>
  exigir(
    await propietario.post(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial/${accion}`, {
      motivo: 'Armar la apertura',
    }),
  );

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariolaborapertura', ['contabilidad']);
  propietario = escenario.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  exigir(
    await entorno.soporte.put('/api/configuracion/cultivos.jornales.tarifa_diaria', { nivel: 'empresa', valor: 100 }),
    204,
  );
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  await registrarLabores();
  // Las labores quedan antes del inicio: por la API ya no se puede mover la fecha con costos vigentes (CU-9d).
  await comoPropietario('update empresas.cargas_iniciales set fecha_de_inicio = $2 where empresa_id = $1', [
    escenario.cuenta.empresaId,
    INICIO,
  ]);
  const inicio = { fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' };
  exigir(await propietario.put('/api/contabilidad/inicio', inicio));
  await prepararCuentas();
});

const enProceso = () => saldoDeLaCuenta(cuentas.enProceso);

describe('una labor anterior al inicio que la apertura traía', () => {
  it('anulada antes de armar: la apertura ya no la trae y no lleva partida', async () => {
    await anular(labores[0]!);

    await carga('cerrar');

    expect(await enProceso()).toBe(160_000);
    expect(await partidasDelOrigen('cultivos.labores', labores[0]!)).toBe(0);
  });

  it('anulada después de armar: la contraria contra la transitoria', async () => {
    await anular(labores[1]!);

    expect(await enProceso()).toBe(80_000);
    expect(await saldoDeLaCuenta(cuentas.transitoria)).toBe(80_000);
    expect(await saldoDeLaCuenta(cuentas.jornales)).toBe(0);
  });

  it('el mes intermedio muestra la diferencia explicada y el de la anulación cuadra', async () => {
    const diferencias = await diferenciasDeCadaMes(propietario, INICIO);

    expect(diferencias[0]).toContain('2026-02-28');
    const febrero = await propietario.post(`${deMes(2, 2026)}/revision`);
    const mensajes = (febrero.cuerpo.hallazgos as { mensaje: string }[]).map(({ mensaje }) => mensaje);
    expect(mensajes.join(' ')).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(mensajes.join(' ')).not.toContain('Falta explicar');
  });

  it('al armar otra vez la contraria se anula y todo cuadra', async () => {
    await carga('reabrir');
    await carga('cerrar');

    expect(await enProceso()).toBe(80_000);
    expect(await saldoDeLaCuenta(cuentas.transitoria)).toBe(0);
    expect(await partidasDelOrigen('cultivos.labores', labores[1]!)).toBe(0);
    expect(await diferenciasDeCadaMes(propietario, INICIO)).toEqual([]);
  });
});
