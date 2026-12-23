/**
 * PL-8g (§37.29, 3 y §37.31, 4 a 6): el finiquito con un reintegro por pagar, el camino de «Devolverlo con el finiquito»
 * (también con la persona recontratada) y que las funciones que lo deciden no crucen de empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario, funcionInterna } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_DESCUENTOS as RUTA, crearDescuento, prestamoDe, recibosDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_RETIROS, fijarTopeDeRetiros, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
import { prepararFiniquitoConReintegros } from './planilla-pl8g-finiquito-con-reintegro.soporte.js';

const entorno = usarEntornoApi();
let escena: Awaited<ReturnType<typeof prepararFiniquitoConReintegros>>;
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let primero: string;
let segundo: string;
/** A: con reintegro por pagar. B: se liquida. C: recontratada, con un reintegro registrado tarde. */
let a: string;
let b: string;
let c: string;
let deA: string;
let deB: string;
let deC: string;

const FIN = '2026-03-08';
const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
const porPagar = (id: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/reintegros`, {
    monto: '50.00',
    motivo: 'Se descontó de más en la planilla',
    forma: 'por_banco',
  });
const configurar = (clave: string, valor: unknown) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
const ficha = async (id: string) => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;
const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
const aprobar = (planillaId: string) =>
  escena.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });

async function finiquito(): Promise<string> {
  const { grupoDePagoId } = escena.escenario;
  const creado = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  ok(creado);
  return creado.cuerpo.id as string;
}

async function consultar(de: CuentaDePrueba, sql: string, parametros: unknown[]): Promise<unknown> {
  const sesion = { cuentaId: de.cuentaId, empresaId: de.empresaId };
  const [fila] = await comoAplicacion<{ r: unknown }>(sesion, { sql, parametros });
  return fila?.r;
}

/** El valor en la empresa dueña y el vacío en la ajena. */
async function enLasDos(sql: string, parametros: unknown[]) {
  return [await consultar(cuenta, sql, parametros), await consultar(ajena, sql, parametros)];
}

beforeAll(async () => {
  escena = await prepararFiniquitoConReintegros(entorno);
  ({ cuenta } = escena);
  [a, b, c] = escena.personas;
  [deA, deB, deC] = escena.prestamos as [string, string, string];
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena al finiquito',
    usuario: 'ajenafiniquito',
    modulos: ['terceros', 'planilla'],
  });
  for (const id of [a, b, c]) {
    ok(
      await cuenta.propietario.post(`/api/planilla/trabajadores/${id}/terminar`, {
        fechaDeFin: FIN,
        causaDeFin: 'fin_de_plazo_u_obra',
        confirmoSinInamovilidad: true,
      }),
    );
  }
  ok(await porPagar(deA));
  // B: su préstamo ya terminado y con un reintegro por pagar, que solo se avisa.
  ok(await porPagar(deB));
  ok(await cuenta.propietario.post(`${RUTA}/${deB}/terminar`, { motivo: 'Ya no se va a seguir descontando' }));
  const { relacion, condicion } = altaDeTrabajador(escena.escenario);
  ok(
    await cuenta.propietario.post(`/api/planilla/trabajadores/${c}/relaciones`, {
      relacion: { ...relacion, fechaDeInicio: '2026-03-16' },
      condicion,
    }),
  );
});

type Fuera = { trabajadorId: string; codigo: string; aviso: string };
const fueraDe = (cuerpo: { sinRecibo: Fuera[] }) => cuerpo.sinRecibo.map(({ trabajadorId }) => trabajadorId).sort();

describe('el finiquito de tres personas con un reintegro por pagar', () => {
  it('deja fuera solo a quien se le debe y, con uno registrado tarde, no aprueba hasta recalcular', async () => {
    primero = await finiquito();
    const calculado = await calcular(primero);
    ok(calculado);
    expect(fueraDe(calculado.cuerpo)).toEqual([a]);
    expect(calculado.cuerpo.sinRecibo[0].aviso).toContain(
      'quedó fuera de este finiquito: la empresa le debe un reintegro. Páguelo y vuelva a calcular; o, para pagarlo ' +
        'en este finiquito, anúlelo, regístrelo enseguida con "Devolverlo con el finiquito" y vuelva a calcular',
    );

    ok(await porPagar(deC));
    const enElFiniquito = `select planilla.reintegros_por_pagar_en_el_finiquito($1::uuid)::int as r`;
    expect(await enLasDos(enElFiniquito, [primero])).toEqual([1, 0]);
    const rechazado = await aprobar(primero);
    expect(rechazado.cuerpo.error.codigo).toBe('finiquito_con_reintegro_por_pagar');
    expect(rechazado.cuerpo.error.mensaje).toContain(
      'Páguelo, o páselo a este finiquito: anúlelo y regístrelo enseguida con "Devolverlo con el finiquito". ' +
        'Después vuelva a calcular. Si hoy no puede, vuelva a calcular igual: esa persona quedará para otro finiquito',
    );
    const recalculado = await calcular(primero);
    ok(recalculado);
    expect(fueraDe(recalculado.cuerpo)).toEqual([a, c].sort());

    const aprobado = await aprobar(primero);

    ok(aprobado);
    expect(aprobado.cuerpo.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'reintegro_por_pagar_de_un_descuento_terminado' }),
    );
  });

  it('con el finiquito apagado, la recontratada sigue la regla de quien trabaja', async () => {
    await configurar('planilla.finiquito.habilitado', false);
    const apagado = [await ficha(deA), await ficha(deC)];
    await configurar('planilla.finiquito.habilitado', true);

    expect(apagado.map((descuento) => descuento.seDevuelveConElFiniquito)).toEqual([true, false]);
    expect((await ficha(deC)).seDevuelveConElFiniquito).toBe(true);
  });

  it('se anula el por pagar, se registra con el finiquito y sale una sola vez, también a la recontratada', async () => {
    const pendientes = await comoPropietario<{ id: string; descuento: string }>(
      `select id, descuento_id as descuento from planilla.abonos_y_reintegros
        where estado = 'por_pagar' and descuento_id = any($1::uuid[])`,
      [[deA, deC]],
    );
    expect(pendientes).toHaveLength(2);
    for (const { id, descuento } of pendientes) {
      const motivo = { motivo: 'Se va a pagar con el finiquito' };
      ok(await escena.sinPagar.post(`${RUTA}/${descuento}/reintegros/${id}/anular`, motivo));
      const registrado = await escena.sinPagar.post(`${RUTA}/${descuento}/reintegros`, {
        monto: '50.00',
        motivo: 'Se devuelve con el finiquito',
        conLaPlanilla: true,
      });
      expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
      expect(registrado.cuerpo.forma).toBe('en_planilla');
    }
    segundo = await finiquito();
    ok(await calcular(segundo));
    const recibos = await recibosDe(cuenta.propietario, segundo);

    const reintegrado = recibos.map((recibo) =>
      recibo.lineas.filter((linea) => linea.codigo.startsWith('REINTEGRO')).map((linea) => linea.monto),
    );
    expect(reintegrado).toEqual([['50.00'], ['50.00']]);
    ok(await aprobar(segundo));
    expect((await ficha(deC)).seDevuelveConElFiniquito).toBe(false);
  });

  it('la ordinaria de la relación nueva no lo repite', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escena.escenario, 2);
    const novedades = [{ ...novedadDeDias(escena.escenario, '2026-03-16'), trabajadorId: c }];
    ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades }));
    ok(await calcular(planilla.id));

    const lineas = (await recibosDe(cuenta.propietario, planilla.id)).flatMap((recibo) => recibo.lineas);

    expect(lineas.length).toBeGreaterThan(0);
    expect(lineas.filter((linea) => linea.codigo.startsWith('REINTEGRO'))).toEqual([]);
  });
});

describe('las funciones sin alcance, con datos reales y desde una empresa ajena', () => {
  it('el finiquito que tomó la relación y a cuáles se devuelve con el finiquito', async () => {
    const tomo = `select planilla.finiquito_tomo_la_relacion_del_descuento($1::uuid) as r`;
    const vaAlFiniquito = `select planilla.descuentos_que_se_devuelven_con_el_finiquito(array[$1]::uuid[], true) as r`;

    expect(await funcionInterna(cuenta.empresaId, tomo, [deB])).toBe(true);
    expect(await funcionInterna(ajena.empresaId, tomo, [deB])).toBe(false);
    // C sigue recontratada y su relación anterior ya tiene finiquito aprobado; A no tiene relación abierta.
    expect(await enLasDos(vaAlFiniquito, [deA])).toEqual([deA, undefined]);
  });

  it('lo repartido de un retiro', async () => {
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
    await configurar('planilla.retiros.separacion_de_funciones', 'avisar');
    const [anticipo, retiro] = [
      await cuenta.propietario.post('/api/planilla/anticipos', { trabajadorId: c, monto: '25.00' }),
      await cuenta.propietario.post(RUTA_DE_RETIROS, {
        forma: 'cheque',
        chequeraId: escena.chequeraId,
        monto: '25.00',
        custodioUsuarioId: (await operadorDeLaCuenta(cuenta)).usuarioId,
      }),
    ];
    ok(anticipo);
    ok(retiro);
    const descuentoId = anticipo.cuerpo.descuento.id as string;
    ok(await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/anticipos`, { descuentoId }));

    const repartido = `select a_anticipos::text as r from planilla.repartido_del_retiro($1::uuid)`;

    expect(await enLasDos(repartido, [retiro.cuerpo.id])).toEqual(['25.00', '0.00']);
  });

  it('por qué cerró lo que una planilla descontaba', async () => {
    const deuda = prestamoDe(escena.escenario, {
      trabajadorId: c,
      clase: 'deuda_con_el_patrono',
      cuota: '10.00',
      montoTotal: '100.00',
      fechaDeInicio: '2026-03-23',
    });
    const { id } = await crearDescuento(cuenta.propietario, deuda);
    const planilla = await crearPlanillaDeLaSemana(cuenta, escena.escenario, 3);
    const novedades = [{ ...novedadDeDias(escena.escenario, '2026-03-23'), trabajadorId: c }];
    ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades }));
    ok(await calcular(planilla.id));
    ok(await aprobar(planilla.id));
    ok(await cuenta.propietario.post(`${RUTA}/${id}/terminar`, { motivo: 'Se le perdona lo que falta' }));

    const causa = `select planilla.causa_de_lo_cerrado_despues_de($1::uuid) as r`;

    expect(await enLasDos(causa, [planilla.id])).toEqual(['condonacion', null]);
  });
});
