import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import { anular, auditoriaDelDia, guardado } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario, funcionInterna } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, RUTA_DE_PLANTACIONES } from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let diaId: string;

const FECHA = '2026-05-11';

const costos = async () => (await e.cuenta.propietario.get(`${RUTA_DE_CICLOS}/${e.cicloId}/costos`)).cuerpo;
const cerrar = () => e.cuenta.propietario.post(`${RUTA_DE_CICLOS}/${e.cicloId}/cerrar`, {});
const apagarPlanilla = () => entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/planilla`);

async function factores(prestaciones: number, cuotas: number): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  for (const [clave, valor] of [
    ['factor_de_prestaciones', prestaciones],
    ['factor_de_cuotas_patronales', cuotas],
  ]) {
    const puesto = await entorno.soporte.put(`/api/configuracion/cultivos.jornales.${clave}`, {
      nivel: 'empresa',
      valor,
    });
    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBeLessThan(300);
  }
}

async function reserva(valor: 'fiscal' | 'ninguna'): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const puesto = await entorno.soporte.put('/api/configuracion/planilla.provisiones.indemnizacion', {
    nivel: 'empresa',
    valor,
    motivo: 'Lo que decidió la empresa con su contador',
  });
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBeLessThan(300);
}

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diaestimado', ['activos-fijos']);
  await cultivos.jornalesDePlanilla(e.cuenta);
});

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('el costo estimado de la mano de obra de una siembra', () => {
  it('sin labores del día no se ofrece', async () => {
    expect((await costos()).manoDeObraEstimada).toBeNull();
  });

  it('con labores anotadas va aparte del costo registrado; sin factores, con las prestaciones provisionadas', async () => {
    const gente = e.gente.slice(0, 2);
    const cuerpo = dias.cuerpoDelDia(e.escenario, {
      cuadrillaId: e.cuadrillaId,
      fecha: FECHA,
      personas: gente.map((id) => dias.presente(id)),
      tarjetas: [dias.tarjeta(e.deshije, gente, { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) })],
    });
    const respuesta = await guardado(e.cuenta.propietario, cuerpo);
    diaId = respuesta.diaId;

    const costo = await costos();

    expect(JSON.stringify(respuesta)).not.toMatch(/estimado/i);
    expect(costo.costoReal).toBe('0.00');
    // 2 jornales de Q130 con su séptimo (×7/6) y la bonificación de Q250 ÷ 30 de esos días y su descanso.
    expect(costo.manoDeObraEstimada).toEqual({
      salarial: '303.33',
      bonificacion: '19.44',
      cuotasPatronales: '0.00',
      // Sin porcentaje propio: 20.83 % de aguinaldo, bono 14 y vacaciones, que es lo que la empresa provisiona.
      prestaciones: '63.18',
      total: '385.95',
      totalConLoEstimado: '385.95',
      faltanCargas: true,
      laboresPendientes: 1,
      laboresIncompletas: 0,
    });
  });

  it('con la reserva para indemnizaciones, el estimado también la cuenta', async () => {
    await reserva('fiscal');
    const conReserva = await costos();
    await reserva('ninguna');

    expect(conReserva.manoDeObraEstimada).toMatchObject({ prestaciones: '88.45', total: '411.22' });
    expect((await costos()).manoDeObraEstimada).toMatchObject({ prestaciones: '63.18' });
  });

  it('suma las cargas de la empresa: cuotas solo por quien cotiza', async () => {
    await factores(30.55, 12.67);
    await comoPropietario('update planilla.trabajadores set afiliado_igss = (id = $2) where empresa_id = $1', [
      e.cuenta.empresaId,
      e.gente[0],
    ]);

    const { manoDeObraEstimada } = await costos();

    expect(manoDeObraEstimada).toMatchObject({
      cuotasPatronales: '19.22',
      prestaciones: '92.67',
      total: '434.66',
      faltanCargas: false,
    });
  });

  it('quien no ve la finca no recibe ninguna fila', async () => {
    const filas = await funcionInterna(
      e.cuenta.empresaId,
      'select count(*)::int as r from planilla.costo_estimado_de_labores($1, $2, $2)',
      [e.escenario.localidadId, FECHA],
    );

    expect(filas).toBe(0);
  });

  it('el rastro del día no guarda los estimados', async () => {
    const corregido = await anular(e.cuenta.propietario, diaId);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBeLessThan(300);

    expect(JSON.stringify(await auditoriaDelDia(diaId))).not.toMatch(/estimado/i);
    expect((await costos()).manoDeObraEstimada).toBeNull();
  });
});

describe('pasar a producción una plantación con labores sin pagar', () => {
  it('no pasa mientras su formación las tenga; sin ellas, siguen las demás reglas', async () => {
    const plantacion = await cultivos.nuevaPlantacion(e);
    const gente = e.gente.slice(4, 6);
    const lugar = cultivos.enLaSiembra(plantacion.cicloId);
    const cuerpo = dias.cuerpoDelDia(e.escenario, {
      cuadrillaId: e.cuadrillaId,
      fecha: '2026-05-13',
      personas: gente.map((id) => dias.presente(id)),
      tarjetas: [dias.tarjeta(e.deshije, gente, { lugar })],
    });
    const { diaId: delDia } = await guardado(e.cuenta.propietario, cuerpo);
    const iniciar = () =>
      e.cuenta.propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/iniciar-produccion`, { fecha: '2026-05-20' });

    const detenido = await iniciar();
    await anular(e.cuenta.propietario, delDia);
    const despues = await iniciar();

    expect(detenido.cuerpo.error).toMatchObject({
      codigo: 'falta_la_mano_de_obra',
      mensaje: 'A esta plantación le falta la mano de obra de 1 labor.',
    });
    expect(despues.cuerpo.error.codigo).toBe('formacion_sin_costo');
  });
});

describe('cerrar una siembra y apagar Planilla', () => {
  it('no se cierra con labores del día sin pagar; sin ellas, el cierre sigue con sus reglas', async () => {
    const gente = e.gente.slice(2, 4);
    const tarjetas = e.lotes.map((lote, i) =>
      dias.tarjeta(e.deshije, [gente[i]!], { orden: i + 1, lugar: cultivos.enLaSiembra(e.cicloId, lote) }),
    );
    const cuerpo = dias.cuerpoDelDia(e.escenario, {
      cuadrillaId: e.cuadrillaId,
      fecha: '2026-05-12',
      personas: gente.map((id) => dias.presente(id)),
      tarjetas,
    });
    const { diaId: otro } = await guardado(e.cuenta.propietario, cuerpo);

    const detenido = await cerrar();
    await anular(e.cuenta.propietario, otro);
    const despues = await cerrar();

    expect(detenido.cuerpo.error).toMatchObject({
      codigo: 'falta_la_mano_de_obra',
      mensaje: 'A esta siembra le falta la mano de obra de 2 labores.',
    });
    expect(despues.cuerpo.error.codigo).toBe('ciclo_sin_cosecha');
  });

  it('Planilla no se apaga mientras Cultivos tome de ella los jornales', async () => {
    const detenido = await apagarPlanilla();

    expect(detenido.cuerpo.error).toMatchObject({ codigo: 'modulo_en_uso' });
    expect(detenido.cuerpo.error.mensaje).toContain('desde el 04/05/2026');
  });

  it('sin ese origen se apaga, y entonces el costo no la nombra', async () => {
    await cultivos.quitarElOrigen();

    const apagada = await apagarPlanilla();

    expect(apagada.estado, JSON.stringify(apagada.cuerpo)).toBeLessThan(300);
    expect((await costos()).manoDeObraEstimada).toBeNull();
  });
});
