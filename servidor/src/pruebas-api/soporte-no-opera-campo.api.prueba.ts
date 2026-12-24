/** SOP-1 en Planilla, Ganadería, Cultivos y Activos fijos: soporte carga catálogos, no la operación del día. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anotarJornada, crearCuadrilla, RUTA_DE_CUADRILLAS, RUTA_DE_JORNADAS } from './planilla-cuadrillas.soporte.js';
import { prestamoDe, RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { darCuentaBancaria, fijarTopeDeRetiros, planillaAprobada, RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { nuevaPersona } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  RUTA_DE_CICLOS,
} from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { esperarNoOpera, filasDe, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de soporte';
const borrarCifra = () => comoPropietario('delete from planilla.parametros_legales where fuente = $1', [FUENTE]);

describe('soporte en Planilla', () => {
  let cuenta: CuentaDePrueba;
  let escenario: EscenarioDePlanilla;

  beforeAll(async () => {
    await borrarCifra();
    const cifra = await entorno.soporte.post('/api/planilla/parametros', {
      clave: 'provision_indemnizacion_fiscal_pct',
      vigenteDesde: '2026-01-01',
      valor: '8.3300',
      fuente: FUENTE,
    });
    expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
    cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Sop planilla',
      usuario: 'propietariosopplanilla',
      modulos: ['terceros', 'planilla', 'bancos'],
    });
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
    escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
    await darCuentaBancaria(cuenta, escenario.trabajadorId);
  });

  afterAll(borrarCifra);

  it('no programa un descuento', async () => {
    const descuento = prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00' });
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    esperarNoOpera(await soporte.post(RUTA_DE_DESCUENTOS, descuento));

    expect(await filasDe(cuenta.empresaId, 'planilla.descuentos_programados')).toEqual([0]);
    expect((await cuenta.propietario.post(RUTA_DE_DESCUENTOS, descuento)).estado).toBe(201);
    expect(await filasDe(cuenta.empresaId, 'planilla.descuentos_programados')).toEqual([1]);
  });

  it('lista y exporta los pagos, pero no descarga el archivo de la banca', async () => {
    const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aprobador',
      apellidos: 'De soporte',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
    });
    const { reciboId } = await planillaAprobada(cuenta, { escenario, semana: 0, aprobador });
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'De planilla', '50000.00');
    const transferencia = { reciboIds: [reciboId], cuentaBancariaId };
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    esperarNoOpera(await soporte.post(`${RUTA_DE_PAGOS}/transferencia`, transferencia));
    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, transferencia);
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    const archivo = `${RUTA_DE_PAGOS}/${pago.cuerpo.id}/archivo-de-banca`;

    esperarNoOpera(await soporte.get(archivo));

    expect((await soporte.get(RUTA_DE_PAGOS)).estado).toBe(200);
    expect((await cuenta.propietario.get(archivo)).estado).toBe(200);
  });

  it('no cambia la tarifa de una cuadrilla con jornadas hechas', async () => {
    const datos = {
      nombre: 'Contratista de soporte',
      clase: 'contratista',
      localidadId: escenario.localidadId,
      contratistaTerceroId: await nuevaPersona(cuenta, { esProveedor: true }),
      contratoEscrito: true,
      mediosPropios: true,
      empresaDirigeElTrabajo: false,
      documentoDeCobro: 'factura',
      tarifaDiaria: '100',
      vigenteDesde: '2026-03-02',
    };
    const cuadrillaId = await crearCuadrilla(cuenta, datos);
    const jornada = await anotarJornada(cuenta, {
      cuadrillaId,
      localidadId: escenario.localidadId,
      fecha: '2026-03-03',
      personas: 20,
    });
    const cambio = { ...datos, tarifaDiaria: '150', tarifaDesde: '2026-03-02' };
    const tarifa = async () => (await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${jornada}`)).cuerpo.tarifaDiaria;
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    esperarNoOpera(await soporte.put(`${RUTA_DE_CUADRILLAS}/${cuadrillaId}`, cambio));

    expect(Number(await tarifa())).toBe(100);
    const hecho = await cuenta.propietario.put(`${RUTA_DE_CUADRILLAS}/${cuadrillaId}`, cambio);
    expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(200);
    expect(Number(await tarifa())).toBe(150);
  });
});

describe('soporte en la operación del campo', () => {
  it('no registra la siembra ni agrega animales a un lote', async () => {
    const e = await armarEscenarioDeSiembras(entorno, 'propietariosopcampo', ['ganaderia']);
    const { propietario } = e.cuenta;
    const parcelaId = await crearParcelaSembrable(e, { codigo: 'P-SOP', uso: 'cultivo_anual' });
    const ciclo = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId));
    expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
    const lote = await propietario.post('/api/ganaderia/lotes', {
      codigo: 'L-1',
      nombre: 'Lote de soporte',
      finalidad: 'engorde',
      fechaDeInicio: '2026-01-01',
      localidadId: e.localidadId,
      especie: 'bovino',
    });
    expect(lote.estado, JSON.stringify(lote.cuerpo)).toBe(201);
    const siembra = `${RUTA_DE_CICLOS}/${ciclo.cuerpo.id}/siembra`;
    const estado = async () => (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cuerpo.id}`)).cuerpo.estado;
    const planeado = await estado();
    const soporte = await soporteEn(entorno, e.cuenta.empresaId);

    esperarNoOpera(await soporte.post(siembra, { fecha: '2026-05-02' }));
    esperarNoOpera(
      await soporte.post(`/api/ganaderia/lotes/${lote.cuerpo.id}/animales`, {
        animalIds: [randomUUID()],
        fecha: '2026-05-02',
      }),
    );
    esperarNoOpera(await soporte.post('/api/ganaderia/ventas', { fecha: '2026-05-02', animalIds: [randomUUID()] }));

    expect(await estado()).toBe(planeado);
    expect((await propietario.post(siembra, { fecha: '2026-05-02' })).estado).toBeLessThan(300);
    expect(await estado()).not.toBe(planeado);
  });

  it('no da de baja por venta un activo fijo', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Sop activos',
      usuario: 'propietariosopactivos',
      modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
    });
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    esperarNoOpera(
      await soporte.post('/api/activos-fijos/bajas', {
        activoId: randomUUID(),
        fecha: '2026-05-02',
        causa: 'venta',
        descripcion: 'Venta',
        autorizadaPor: 'Gerencia',
      }),
    );

    expect(await filasDe(cuenta.empresaId, 'activos_fijos.bajas')).toEqual([0]);
  });
});
