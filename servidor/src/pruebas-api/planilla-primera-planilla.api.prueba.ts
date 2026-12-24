import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto, prepararEscenario } from './planilla-trabajadores.soporte.js';

/**
 * PL-PROV: una empresa recién creada, sin datos patronales, sin configurar nada y sin que soporte cargue cifras, calcula y
 * aprueba su primera planilla con los valores de fábrica y las cifras que traen las migraciones.
 */
const CLAVE = 'provision_indemnizacion_fiscal_pct';
const MIGRACION = new URL('../modulos/planilla/migraciones/0127_pl_prov_cifra_de_indemnizacion.sql', import.meta.url);
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const cargarLaCifra = async () => comoPropietario(await readFile(MIGRACION, 'utf8'), []);
const filasDeLaCifra = () =>
  comoPropietario<{ version: number; valor: string }>(
    'select version, valor from planilla.parametros_legales where clave = $1',
    [CLAVE],
  );
const rastros = () => comoPropietario(`select 1 from core.bitacora_superacceso where detalle->>'clave' = $1`, [CLAVE]);

beforeAll(async () => {
  // Otras pruebas del mismo worker cargan la clave como soporte: se deja como la deja la migración en una instalación.
  await comoPropietario('delete from planilla.parametros_legales where clave = $1', [CLAVE]);
  await cargarLaCifra();
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Primera planilla',
    usuario: 'primeraplanilla',
    modulos: ['terceros', 'planilla'],
  });
});

describe('la migración de la cifra de la provisión de indemnización', () => {
  it('la carga una sola vez, con su rastro en la bitácora de superacceso', async () => {
    await cargarLaCifra();

    expect(await filasDeLaCifra()).toEqual([{ version: 1, valor: '8.3300' }]);
    expect(await rastros()).toHaveLength(1);
  });
});

/** Una persona con sueldo mensual de Q4,500 en un grupo mensual: el alta mínima para tener algo que calcular. */
async function sueldoMensual(): Promise<{ localidadId: string; grupoDePagoId: string }> {
  const escenario = await prepararEscenario(cuenta);
  const sueldo = { tipoDePago: 'sueldo', periodicidad: 'mensual', salarioBase: '4500', unidadDelSalario: 'mes' };
  const puesto = await crear('/api/planilla/puestos', datosDePuesto(500, sueldo));
  const grupo = await crear('/api/planilla/grupos-de-pago', {
    codigo: 'MEN-1',
    nombre: 'Mensual',
    periodicidad: 'mensual',
    fechaAncla: '2026-01-01',
    localidadId: null,
    activo: true,
  });
  const propio = { ...escenario, puestoId: puesto.id, grupoDePagoId: grupo.id };
  const relacion = { fechaDeInicio: '2025-01-01', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null };
  await crear('/api/planilla/trabajadores', altaDeTrabajador(propio, { relacion }));
  return { localidadId: propio.localidadId, grupoDePagoId: grupo.id };
}

/** Otra persona que aprueba, con acceso al grupo y a la localidad de la planilla. */
async function quienAprueba({ localidadId, grupoDePagoId }: { localidadId: string; grupoDePagoId: string }) {
  const otra = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Aprueba',
    permisos: ['planilla.planillas.ver', 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  const { usuario } = (await otra.get('/api/sesion')).cuerpo;
  await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuario.id}`, { localidadIds: [localidadId] });
  await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${usuario.id}`, { grupoIds: [grupoDePagoId] });
  return otra;
}

async function crear(ruta: string, cuerpo: unknown) {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(201);
  return respuesta.cuerpo;
}

describe('la primera planilla de una empresa recién creada', () => {
  it('se calcula, con la indemnización fiscal de fábrica, y se aprueba sin configurar nada', async () => {
    const alta = await sueldoMensual();
    const { grupoDePagoId } = alta;
    const planilla = await crear(RUTA_DE_PLANILLAS, { grupoDePagoId, desde: '2026-03-01', hasta: '2026-03-31' });
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;

    const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const [recibo] = (await cuenta.propietario.get(`${ruta}/recibos`)).cuerpo;
    // La aprueba otra persona: que quien calcula no apruebe es un control de fábrica (P-6), no una cifra que falte.
    const aprobacion = await (await quienAprueba(alta)).post(`${ruta}/aprobar`, {});

    const lineas: Array<{ codigo: string; monto: string }> = recibo.lineas;
    expect(lineas.find(({ codigo }) => codigo === 'PROV_INDEMNIZ')?.monto).toBe('374.85');
    expect(aprobacion.estado, JSON.stringify(aprobacion.cuerpo)).toBe(200);
  });
});
