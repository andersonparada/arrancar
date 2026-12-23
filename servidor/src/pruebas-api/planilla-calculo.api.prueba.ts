import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
  apagarElComplemento,
} from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let semanaActual = 0;

const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];

/** La provisión fiscal de la indemnización no viene en la semilla (§18): soporte la carga cuando el contador la confirma. */
beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cálculo',
    usuario: 'propietariocalculo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await apagarElComplemento(entorno, cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De planilla',
    permisos: [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De cálculo',
    permisos: [...PERMISOS_BASE, 'planilla.planillas.calcular', 'planilla.planillas.aprobar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

/** Una planilla nueva con cinco días trabajados, lista para calcular. */
async function planillaConDias(): Promise<string> {
  const periodo = semanaActual;
  semanaActual += 1;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, periodo);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * periodo));
  const novedades = [0, 1, 2, 3, 4].map((dia) => {
    const fecha = new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10);
    return novedadDeDias(escenario, fecha);
  });
  const registro = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  if (registro.estado !== 201) throw new Error(`Novedades: ${registro.estado} ${JSON.stringify(registro.cuerpo)}`);
  return planilla.id;
}

const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

/** Aprueba con el motivo del salario bajo el mínimo (el jornal de Q110 queda bajo el mínimo agrícola). */
const aprobar = (planillaId: string, cliente: ClienteApi = aprobador) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);

const calcular = (planillaId: string, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

describe('calcular una planilla por API', () => {
  it('guarda el recibo con sus líneas, avisos y totales, y deja la planilla calculada', async () => {
    const planillaId = await planillaConDias();

    const respuesta = await calcular(planillaId);
    const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.planilla).toMatchObject({ estado: 'calculada' });
    expect(recibos.cuerpo).toHaveLength(1);
    const [recibo] = recibos.cuerpo;
    expect(recibo.trabajadorId).toBe(escenario.trabajadorId);
    expect(recibo.lineas.length).toBeGreaterThan(0);
    expect(Number(recibo.devengado)).toBeGreaterThanOrEqual(550);
    expect(respuesta.cuerpo.planilla.totalDevengado).toBe(recibo.devengado);
  });

  it('recalcular conserva el número del recibo y no lo duplica', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    const primero = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;

    const otra = await calcular(planillaId);
    const segundo = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;

    expect(otra.estado).toBe(200);
    expect(segundo).toHaveLength(1);
    expect(segundo[0].numero).toBe(primero[0].numero);
  });

  it('pide el permiso de ver montos', async () => {
    const planillaId = await planillaConDias();

    const respuesta = await calcular(planillaId, sinMontos);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('una planilla sin nadie a quien calcular responde 422', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 40);

    const respuesta = await calcular(planilla.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('planilla_sin_recibos');
  });

  it('volver a borrador borra los recibos y deja el rastro', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/volver-a-borrador`, {});
    const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'borrador', totalNeto: '0.00' });
    expect(recibos.cuerpo).toHaveLength(0);
    const rastro = await rastroDe('planilla.planillas', planillaId);
    expect(rastro.map((fila) => fila.accion)).toContain('corregir');
  });
});

describe('ajustar una línea', () => {
  it('cambia el monto con su motivo, recalcula los totales y exige el motivo', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
    const linea = recibo.lineas.find((l: { tipo: string }) => l.tipo === 'ingreso');
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${linea.id}`;

    const sinMotivo = await cuenta.propietario.patch(ruta, { monto: '700.00', motivo: '' });
    const ajustado = await cuenta.propietario.patch(ruta, { monto: '700.00', motivo: 'Corrección de la asistencia' });

    expect(sinMotivo.estado).toBe(400);
    expect(ajustado.estado).toBe(200);
    const nuevo = ajustado.cuerpo.lineas.find((l: { id: string }) => l.id === linea.id);
    expect(nuevo).toMatchObject({ monto: '700.00', origen: 'ajuste_manual' });
    expect(Number(ajustado.cuerpo.devengado)).toBe(Number(recibo.devengado) - Number(linea.monto) + 700);
  });
});

describe('ajustar una línea recalcula lo que depende de ella (§24)', () => {
  it('las provisiones concuerdan con la base nueva y recalcular avisa que descarta el ajuste', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
    const jornal = recibo.lineas.find((l: { codigo: string }) => l.codigo === 'JORNAL');
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${jornal.id}`;

    const ajustado = await cuenta.propietario.patch(ruta, { monto: '300.00', motivo: 'Corrección de la asistencia' });

    expect(ajustado.estado, JSON.stringify(ajustado.cuerpo)).toBe(200);
    const aguinaldo = ajustado.cuerpo.lineas.find((l: { codigo: string }) => l.codigo === 'PROV_AGUINALDO');
    expect(Math.round(Number(aguinaldo.monto) * 100)).toBe(
      Math.round((Number(ajustado.cuerpo.baseOrdinaria) * 100) / 12),
    );
    expect(Number(ajustado.cuerpo.baseOrdinaria)).toBeGreaterThan(Number(recibo.baseOrdinaria));
    const otra = await calcular(planillaId);
    expect(otra.cuerpo.ajustesDescartados).toBe(1);
    const sinAjustes = await calcular(planillaId);
    expect(sinAjustes.cuerpo.ajustesDescartados).toBe(0);
  });
});

describe('aprobar y anular', () => {
  it('quien calculó no puede aprobar; otra persona sí, y queda el rastro y el evento', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);

    const propia = await aprobar(planillaId, cuenta.propietario);
    const ficha = await aprobador.get(`${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`);
    const sinMotivo = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {});
    const aprobada = await aprobar(planillaId);

    expect(propia.estado).toBe(422);
    expect(propia.cuerpo.error.codigo).toBe('interviniente_no_puede_aprobar');
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_bajo_minimo_requerido');
    expect(ficha.estado).toBe(200);
    expect(aprobada.estado).toBe(200);
    expect(aprobada.cuerpo).toMatchObject({ estado: 'aprobada', aprobadaPorLaMismaPersona: false });
    const rastro = await rastroDe('planilla.planillas', planillaId);
    expect(rastro.map((fila) => fila.accion)).toContain('autorizar');
    const eventos = await comoPropietario<{ nombre: string }>(
      `select nombre from core.registro_de_eventos where datos->>'planillaId' = $1`,
      [planillaId],
    );
    expect(eventos.map((e) => e.nombre)).toEqual(['planilla.planilla_aprobada']);
  });

  it('una planilla aprobada no se descarta: se anula', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    await aprobar(planillaId);

    const respuesta = await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${planillaId}`);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('planilla_no_editable');
  });

  it('sin ver montos no se aprueba', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);

    const respuesta = await aprobar(planillaId, sinMontos);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('anular una aprobada pide motivo, libera las novedades, invalida los recibos y publica el evento', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    await aprobar(planillaId);

    const sinMotivo = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: '' });
    const anulada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, {
      motivo: 'Se calculó con el grupo equivocado',
      fecha: '2026-03-20',
    });

    expect(sinMotivo.estado).toBe(400);
    expect(anulada.estado).toBe(200);
    expect(anulada.cuerpo.estado).toBe('anulada');
    const libres = await comoPropietario<{ pendientes: string }>(
      `select count(*) filter (where planilla_id is not null)::text as pendientes
         from planilla.novedades where trabajador_id = $1 and fecha between $2 and $3`,
      [escenario.trabajadorId, anulada.cuerpo.desde, anulada.cuerpo.hasta],
    );
    expect(libres[0]!.pendientes).toBe('0');
    const vigentes = await comoPropietario<{ vigentes: string }>(
      `select count(*) filter (where vigente)::text as vigentes from planilla.recibos where planilla_id = $1`,
      [planillaId],
    );
    expect(vigentes[0]!.vigentes).toBe('0');
    const eventos = await comoPropietario<{ nombre: string }>(
      `select nombre from core.registro_de_eventos where datos->>'planillaId' = $1 order by numero`,
      [planillaId],
    );
    expect(eventos.map((e) => e.nombre)).toEqual(['planilla.planilla_aprobada', 'planilla.planilla_anulada']);
    const rastro = await rastroDe('planilla.planillas', planillaId);
    expect(rastro.map((fila) => fila.accion)).toContain('anular');
  });

  it('una complementaria nace en borrador de una ordinaria aprobada', async () => {
    const planillaId = await planillaConDias();
    await calcular(planillaId);
    await aprobar(planillaId);

    const nueva = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/complementaria`, {});
    const deUnaBorrador = await cuenta.propietario.post(
      `${RUTA_DE_PLANILLAS}/${await planillaConDias()}/complementaria`,
      {},
    );

    expect(nueva.estado).toBe(201);
    expect(nueva.cuerpo).toMatchObject({ tipo: 'complementaria', estado: 'borrador' });
    expect(deUnaBorrador.estado).toBe(400);
  });
});
