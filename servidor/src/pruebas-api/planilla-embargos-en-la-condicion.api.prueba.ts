/**
 * Un embargo no se asigna en la condición del trabajador (PL-CT, respuesta del representante del 2026-12-21): la API lo
 * rechaza con 422, y un dato ya guardado da 422 al calcular y al aprobar, nunca un 500.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_BASE_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let paraCalcular: EscenarioDePlanilla;
let paraAprobar: EscenarioDePlanilla;
let embargoJudicialId: string;
let propioId: string;

const idDeEmbargoJudicial = async (de: CuentaDePrueba): Promise<string> => {
  const lista = (await de.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{ id: string; codigo: string }>;
  return lista.find((concepto) => concepto.codigo === 'EMB_JUDICIAL')!.id;
};

const SIN_DATOS_DE_LA_ORDEN = /juzgado|expediente|beneficiari/i;

const FUENTE = 'Acuerdo de embargos en la condición';

beforeAll(async () => {
  await comoPropietario('delete from planilla.parametros_legales where fuente = $1', [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Embargos en la condición',
    usuario: 'propietarioembargoscondicion',
    modulos: ['terceros', 'planilla'],
  });
  paraCalcular = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Embargos aprobados',
    usuario: 'propietarioembargosaprobar',
    modulos: ['terceros', 'planilla'],
  });
  aprobador = await crearUsuarioConPermisos(entorno, otraCuenta, {
    nombres: 'Aprobador',
    apellidos: 'De embargos',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  paraAprobar = await prepararPlanilla(otraCuenta, { jornalDelPuesto: '300' });
  const lista = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  embargoJudicialId = lista.find((concepto) => concepto.codigo === 'EMB_JUDICIAL')!.id;
  const propio = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: 'EMB_PROPIO',
    nombre: 'Embargo propio',
    nombreEnRecibo: null,
    tipo: 'descuento',
    naturaleza: 'embargo_alimentos',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: '10',
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 900,
    imprimir: true,
    activo: true,
  });
  if (propio.estado !== 201) throw new Error(`Concepto: ${propio.estado} ${JSON.stringify(propio.cuerpo)}`);
  propioId = propio.cuerpo.id;
});

afterAll(async () => {
  await comoPropietario('delete from planilla.parametros_legales where fuente = $1', [FUENTE]);
});

const conConcepto = (conceptoId: string) => ({
  ajustes: {},
  conceptos: [{ conceptoId, valor: '10', cantidad: null, consentimientoEn: null }],
});

describe('la API rechaza el embargo en la condición', () => {
  it.each([
    ['EMB_JUDICIAL de ley', () => embargoJudicialId],
    ['un concepto propio de naturaleza embargo', () => propioId],
  ])('%s: 422 con código propio y sin datos de la orden', async (_nombre, conceptoId) => {
    const persona = { ...paraCalcular, terceroId: await nuevaPersona(cuenta) };
    const alta = altaDeTrabajador(persona, { condicion: conConcepto(conceptoId()) });

    const respuesta = await cuenta.propietario.post('/api/planilla/trabajadores', alta);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('embargo_en_la_condicion');
    expect(respuesta.cuerpo.error.mensaje).toBe('Los embargos se registran en Descuentos, con su orden judicial.');
  });
});

const insertarEnLaCondicion = (escenario: EscenarioDePlanilla, conceptoId: string) =>
  comoPropietario(
    `insert into planilla.conceptos_de_condicion (empresa_id, condicion_id, concepto_id, localidad_id, grupo_de_pago_id, valor)
     select empresa_id, id, $2, localidad_id, grupo_de_pago_id, 10 from planilla.condiciones where id = $1`,
    [escenario.condicionId, conceptoId],
  );

describe('un dato ya guardado no tumba la planilla con un 500', () => {
  it('calcular responde 422 con la persona y el concepto, sin datos de la orden', async () => {
    await insertarEnLaCondicion(paraCalcular, embargoJudicialId);
    const planillaId = await planillaConDias(cuenta, { escenario: paraCalcular, semana: 0 });

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('embargo_sin_orden');
    expect(respuesta.cuerpo.error.mensaje).toContain('EMB_JUDICIAL');
    expect(respuesta.cuerpo.error.mensaje).not.toMatch(SIN_DATOS_DE_LA_ORDEN);
  });

  it('aprobar responde 422 si el recibo ya trae un embargo sin descuento programado', async () => {
    const planillaId = await planillaConDias(otraCuenta, { escenario: paraAprobar, semana: 0 });
    const calculada = await otraCuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    await comoPropietario(
      `insert into planilla.lineas_de_recibo (empresa_id, recibo_id, concepto_id, tipo, naturaleza, afecta_seguridad_social,
         afecta_isr, afecta_indemnizacion, afecta_aguinaldo_bono14, afecta_vacaciones, cuenta_para_minimo, monto, origen,
         localidad_id, grupo_de_pago_id)
       select l.empresa_id, l.recibo_id, $2, 'descuento', 'embargo_judicial', false, false, false, false, false, false, 1,
         'condicion', l.localidad_id, l.grupo_de_pago_id
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       where r.planilla_id = $1 limit 1`,
      [planillaId, await idDeEmbargoJudicial(otraCuenta)],
    );

    const respuesta = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('embargo_sin_orden');
    expect(respuesta.cuerpo.error.mensaje).not.toMatch(SIN_DATOS_DE_LA_ORDEN);
  });
});
