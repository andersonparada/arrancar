/**
 * Lo que Activos fijos responde a Contabilidad de sus saldos iniciales (`contabilidad.saldos_de_auxiliares`, apertura),
 * contra PostgreSQL: la suma por clase con varios activos y fechas, las obras en construcción, las bajas, el aislamiento
 * entre empresas y la partida de apertura al cerrar la carga.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import { baja } from './soporte/escenario-de-bajas-de-activos.js';
import { cargarSaldo, fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const INICIO = '2026-03-01';
const CORTE = '2026-02-28';
const MODULOS = ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let segundaEmpresaId: string;
let vehiculosId: string;
let herramientasId: string;

/** La pregunta de Contabilidad, hecha por el mediador en la empresa dada; devuelve rol, llave y monto ordenados. */
async function saldosDe(de: CuentaDePrueba, fecha: string, empresaId = de.empresaId) {
  const operador = { ...(await operadorDeLaCuenta(de)), empresaId };
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
  );
  const { lineas } = respuestas.find(({ modulo }) => modulo === 'activos-fijos')!.respuesta!;
  return lineas.map((l) => [l.rol, l.llave, l.montoCentavos]).sort();
}

const esperado = (...lineas: Array<[string, string | null, number]>) => lineas.sort();

async function activarEmpresa(empresaId: string): Promise<void> {
  const respuesta = await cuenta.propietario.put('/api/sesion/empresa-activa', { empresaId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function cargarEnSegundaEmpresa(): Promise<void> {
  const otra = await cuenta.propietario.post('/api/empresas', { nombre: 'Segunda de la cuenta' });
  expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
  segundaEmpresaId = otra.cuerpo.id as string;
  await activarEmpresa(segundaEmpresaId);
  const carga = await fijarFechaDeInicio({ ...cuenta, empresaId: segundaEmpresaId }, INICIO);
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  await cargarSaldo(cuenta, await claseDe(cuenta, 'Vehículos'), {
    costo: '900.00',
    depreciacionAcumuladaContable: '0.00',
    depreciacionAcumuladaFiscal: '0.00',
  });
  await activarEmpresa(cuenta.empresaId);
}

/** Dos vehículos (uno se dará de baja), una herramienta sin acumulada y una obra sin terminar. */
async function cargarLaEmpresa(): Promise<string> {
  await cargarSaldo(cuenta, vehiculosId);
  const porBajar = await cargarSaldo(cuenta, vehiculosId, {
    fechaDeAdquisicion: '2025-06-10',
    fechaDeInicioDeUso: '2025-07-01',
    costo: '30000.50',
    depreciacionAcumuladaContable: '1000.25',
    depreciacionAcumuladaFiscal: '0.00',
  });
  const sinAcumulada = { depreciacionAcumuladaContable: '0.00', depreciacionAcumuladaFiscal: '0.00' };
  await cargarSaldo(cuenta, herramientasId, { ...sinAcumulada, costo: '500.00' });
  await cargarSaldo(cuenta, herramientasId, {
    ...sinAcumulada,
    enConstruccion: true,
    fechaDeInicioDeUso: null,
    costo: '7000.00',
  });
  return porBajar.activoId as string;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Apertura AF', usuario: 'aperturaactivos', modulos: MODULOS });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Apertura AF ajena', usuario: 'aperturaajena', modulos: MODULOS });
  vehiculosId = await claseDe(cuenta, 'Vehículos');
  herramientasId = await claseDe(cuenta, 'Herramientas');
  await fijarFechaDeInicio(cuenta, INICIO);
  await fijarFechaDeInicio(ajena, INICIO);
  await cargarSaldo(ajena, await claseDe(ajena, 'Vehículos'), { costo: '111111.00' });
  await cargarEnSegundaEmpresa();
});

describe('saldos iniciales que Activos fijos responde a Contabilidad', () => {
  let porBajar: string;
  const completos = () =>
    esperado(
      ['activo_fijo', vehiculosId, 15_000_050],
      ['depreciacion_acumulada', vehiculosId, -5_100_025],
      ['activo_fijo', herramientasId, 50_000],
      ['construcciones_en_curso', null, 700_000],
    );

  beforeAll(async () => {
    porBajar = await cargarLaEmpresa();
  });

  it('suma por clase, aparta lo que seguía en construcción y omite la acumulada en cero', async () => {
    expect(await saldosDe(cuenta, CORTE)).toEqual(completos());
  });

  it('antes del corte no hay nada', async () => {
    expect(await saldosDe(cuenta, '2026-02-27')).toEqual([]);
  });

  it('cada empresa solo ve lo suyo, de la misma cuenta o de otra', async () => {
    await activarEmpresa(segundaEmpresaId);
    const claseDeLaSegunda = await claseDe(cuenta, 'Vehículos');
    await activarEmpresa(cuenta.empresaId);
    const claseAjena = await claseDe(ajena, 'Vehículos');

    expect(await saldosDe(cuenta, CORTE, segundaEmpresaId)).toEqual(
      esperado(['activo_fijo', claseDeLaSegunda, 90_000]),
    );
    expect(await saldosDe(ajena, CORTE)).toEqual(
      esperado(['activo_fijo', claseAjena, 11_111_100], ['depreciacion_acumulada', claseAjena, -5_000_000]),
    );
  });

  it('el dado de baja cuenta hasta el día anterior a su baja', async () => {
    const respuesta = await cuenta.propietario.post(
      '/api/activos-fijos/bajas',
      baja(porBajar, { fecha: '2026-05-10' }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const sinElBajado = esperado(
      ['activo_fijo', vehiculosId, 12_000_000],
      ['depreciacion_acumulada', vehiculosId, -5_000_000],
      ['activo_fijo', herramientasId, 50_000],
      ['construcciones_en_curso', null, 700_000],
    );

    expect(await saldosDe(cuenta, '2026-05-09')).toEqual(completos());
    expect(await saldosDe(cuenta, '2026-05-10')).toEqual(sinElBajado);
  });
});

describe('la partida de apertura al cerrar la carga', () => {
  it('Contabilidad recibe los saldos y arma la partida de Activos fijos contra la puente', async () => {
    const cliente = ajena.propietario;
    const inicio = await cliente.put('/api/contabilidad/inicio', {
      fecha: INICIO,
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
    });
    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    await cliente.post('/api/contabilidad/cuentas', {
      codigo: '1',
      nombre: 'Activo',
      esDeDetalle: false,
      naturaleza: 'deudora',
      tipo: 'balance',
    });
    const clase = await claseDe(ajena, 'Vehículos');
    const enlaces = [
      ['activo_fijo', clase, '1.1'],
      ['depreciacion_acumulada', clase, '1.2'],
      ['puente_de_apertura', null, '1.3'],
    ] as const;
    for (const [rol, llave, codigo] of enlaces) {
      const cuentaId = await crearCuentaDeDetalle(cliente, { codigo, nombre: `Cuenta ${codigo}` });
      expect((await cliente.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId })).estado).toBe(200);
    }

    const revision = await cliente.get(rutaDeCarga(ajena, 'revision-de-cierre'));
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    const cierre = await cliente.post(rutaDeCarga(ajena, 'cerrar'), { motivo: 'Prueba de la apertura' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const partidas = await cliente.get('/api/contabilidad/partidas?tipo=apertura&limite=50');

    expect(partidas.cuerpo.elementos).toEqual([
      expect.objectContaining({ origenModulo: 'activos-fijos', estado: 'contabilizada' }),
    ]);
    // Sin movimientos posteriores a la carga no hay nada que separar ni que avisar.
    const vista = await cliente.get(`/api/contabilidad/inicio/vista-previa-de-aperturas?fecha=${INICIO}`);
    expect(vista.cuerpo.modulos).toEqual([expect.objectContaining({ desglose: null, pendientes: [] })]);
  });
});
