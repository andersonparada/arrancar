import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  anular,
  aprobar,
  calcular,
  complementariaConBono,
  personaConFiniquito,
  personaTomada,
  pendiente,
  preparar,
  unRato,
  MOTIVOS,
  type Escena,
} from './planilla-doble-pago-de-prestaciones.soporte.js';

/** PL-20b: dos aprobaciones (o aprobar y anular) de la misma persona no corren a la vez. */
const entorno = usarEntornoApi();

async function escenaCon(nombre: string, usuario: string): Promise<Escena & { complementaria: string }> {
  const escena = await personaConFiniquito(
    await preparar(entorno, { nombre, usuario, fuente: `Acuerdo de prueba ${usuario}` }),
  );
  const complementaria = await complementariaConBono(escena.contabilidad, {
    originalId: escena.ultimaOrdinaria,
    monto: '10.00',
  });
  return { ...escena, complementaria };
}

/** Lanza las dos en orden mientras la persona está tomada, comprueba que esperan y la suelta. */
async function aLaVez<T>(escena: Escena, operaciones: [() => Promise<T>, () => Promise<T>]): Promise<T[]> {
  const tomada = await personaTomada(escena.contabilidad);
  try {
    const primera = operaciones[0]();
    await unRato();
    const segunda = operaciones[1]();
    const antes = await Promise.race([primera, segunda, unRato()]);
    await tomada.query('commit');
    expect(antes).toBe(pendiente);
    return await Promise.all([primera, segunda]);
  } finally {
    await tomada.end();
  }
}

describe('dos aprobaciones a la vez: finiquito y pago a mano', () => {
  let escena: Escena & { complementaria: string };

  beforeAll(async () => {
    escena = await escenaCon('A la vez uno', 'bonoalavezuno');
  });

  it('con el finiquito delante, el pago a mano espera y después pide motivo', async () => {
    const { contabilidad, finiquito, complementaria } = escena;
    const [primero, segundo] = await aLaVez(escena, [
      () => aprobar(contabilidad, finiquito),
      () => aprobar(contabilidad, complementaria),
    ]);
    expect(primero!.estado, JSON.stringify(primero!.cuerpo)).toBe(200);
    expect(segundo!.cuerpo.error?.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
  });
});

describe('con el pago a mano delante', () => {
  let escena: Escena & { complementaria: string };

  beforeAll(async () => {
    escena = await escenaCon('A la vez dos', 'bonoalavezdos');
  });

  it('el finiquito espera y después pide volver a calcular', async () => {
    const { contabilidad, finiquito, complementaria } = escena;
    const [primero, segundo] = await aLaVez(escena, [
      () => aprobar(contabilidad, complementaria),
      () => aprobar(contabilidad, finiquito),
    ]);
    expect(primero!.estado, JSON.stringify(primero!.cuerpo)).toBe(200);
    expect(segundo!.cuerpo.error?.codigo).toBe('prestacion_por_recalcular');
  });

  it('aprobar el finiquito y anular el pago que resta, a la vez: la anulación se rechaza', async () => {
    const { contabilidad, finiquito, complementaria } = escena;
    await calcular(contabilidad, finiquito);
    const [primero, segundo] = await aLaVez(escena, [
      () => aprobar(contabilidad, finiquito),
      () => anular(contabilidad, complementaria),
    ]);
    expect(primero!.estado, JSON.stringify(primero!.cuerpo)).toBe(200);
    expect(segundo!.cuerpo.error?.codigo).toBe('pago_ya_restado_por_otra_planilla');
  });
});

describe('anular delante de aprobar', () => {
  let escena: Escena & { complementaria: string };

  beforeAll(async () => {
    escena = await escenaCon('A la vez tres', 'bonoalaveztres');
    expect((await aprobar(escena.contabilidad, escena.complementaria)).estado).toBe(200);
    await calcular(escena.contabilidad, escena.finiquito);
  });

  it('el finiquito que restaba el pago anulado pide volver a calcular', async () => {
    const { contabilidad, finiquito, complementaria } = escena;
    const [primero, segundo] = await aLaVez(escena, [
      () => anular(contabilidad, complementaria),
      () => aprobar(contabilidad, finiquito),
    ]);
    expect(primero!.estado, JSON.stringify(primero!.cuerpo)).toBe(200);
    expect(segundo!.cuerpo.error?.codigo).toBe('prestacion_por_recalcular');
    const planillaDespues = await contabilidad.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}`);
    expect(planillaDespues.cuerpo.estado).toBe('calculada');
  });
});

describe('aprobar mientras otro toma a la persona y después sus descuentos, como al autorizar un embargo', () => {
  it('no hay interbloqueo: la aprobación espera a la persona antes de tocar los descuentos', async () => {
    const contabilidad = await preparar(entorno, {
      nombre: 'A la vez embargo',
      usuario: 'bonoalavezembargo',
      fuente: 'Acuerdo de prueba a la vez embargo',
    });
    const { cuenta, escenario } = contabilidad;
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '10.00', montoTotal: '100.00' }));
    const planilla = await planillaConDias(cuenta, { escenario, semana: 1 });
    await calcular(contabilidad, planilla);
    const tomada = await personaTomada(contabilidad);
    try {
      const aprobando = contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, MOTIVOS);
      expect(await Promise.race([aprobando, unRato()])).toBe(pendiente);
      await tomada.query("set local lock_timeout = '2s'");
      await tomada.query('select id from planilla.descuentos_programados where trabajador_id = $1 for update', [
        escenario.trabajadorId,
      ]);
      await tomada.query('commit');
      const aprobada = await aprobando;
      expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    } finally {
      await tomada.end();
    }
  });
});
