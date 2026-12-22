/**
 * PL-8d, hallazgos de la revisión (diseño de Planilla §37.17, puntos 2 y 6): la condonación o el reintegro pendiente sigue a la
 * persona al grupo que le toca en la fecha de la novedad, se paga una vez y no traba la planilla; sus líneas no se ajustan.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let puestoId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cambio de grupo',
    usuario: 'cambiodegrupopl',
    modulos: ['terceros', 'planilla'],
  });
  for (const [clave, valor] of [
    ['planilla.anticipos.separacion_de_funciones', 'avisar'],
    ['planilla.provisiones.indemnizacion', 'ninguna'],
  ] as const) {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  }
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '300' }));
  puestoId = puesto.cuerpo.id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Grupos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};
const pedirAprobacion = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Jornal de prueba bajo el mínimo' });
const aprobar = async (planillaId: string) => {
  const respuesta = await pedirAprobacion(planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};
const calcularYAprobar = async (planillaId: string) => {
  await calcular(planillaId);
  await aprobar(planillaId);
};

/** El lunes de la semana `n` más `dias`. */
const diaDe = (n: number, dias: number) =>
  new Date(Date.parse(semana(n).desde) + dias * 86_400_000).toISOString().slice(0, 10);

const novedadesDe = (trabajadorId: string) =>
  comoPropietario<{ id: string; grupo: string; fecha: string; planilla: string | null }>(
    `select id, grupo_de_pago_id as grupo, fecha::text as fecha, planilla_id as planilla from planilla.novedades
      where trabajador_id = $1 and origen = 'descuentos' and estado = 'vigente' order by monto`,
    [trabajadorId],
  );

/** Deja las novedades pendientes de la persona en el miércoles de la semana `n`, para no depender de la fecha de hoy. */
const fecharEn = (trabajadorId: string, n: number) =>
  comoPropietario(`update planilla.novedades set fecha = $2 where trabajador_id = $1 and origen = 'descuentos'`, [
    trabajadorId,
    diaDe(n, 2),
  ]);

const lineasDeLasNovedades = (ids: string[]) =>
  comoPropietario<{ novedad: string; planilla: string }>(
    `select l.novedad_id as novedad, r.planilla_id as planilla from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id and r.vigente where l.novedad_id = any($1)`,
    [ids],
  );

interface Caso {
  origen: EscenarioDePlanilla;
  destino: EscenarioDePlanilla;
  ids: string[];
}

/** Una persona en su grupo, con una condonación o un reintegro pendiente, y otro grupo al que pasará. */
async function preparar(tipo: 'condonacion' | 'reintegro', n: number): Promise<Caso> {
  const origen = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  const destino = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  const clase = tipo === 'condonacion' ? 'deuda_con_el_patrono' : 'prestamo_de_tercero';
  const { id } = await crearDescuento(
    cuenta.propietario,
    prestamoDe(origen, { clase, cuota: '40.00', montoTotal: '100.00' }),
  );
  if (tipo === 'condonacion') {
    const terminado = await cuenta.propietario.post(`${RUTA}/${id}/terminar`, { motivo: 'Se le perdona la deuda' });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
  } else {
    await calcularYAprobar(await planillaConDias(cuenta, { escenario: origen, semana: 0 }));
    const reintegro = await cuenta.propietario.post(`${RUTA}/${id}/reintegros`, {
      monto: '20.00',
      motivo: 'Se descontó de más en la planilla',
    });
    expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBe(201);
  }
  await fecharEn(origen.trabajadorId, n);
  const ids = (await novedadesDe(origen.trabajadorId)).map((novedad) => novedad.id);
  expect(ids).toHaveLength(tipo === 'condonacion' ? 2 : 1);
  return { origen, destino, ids };
}

const cambiarDeGrupo = async ({ origen, destino }: Caso, vigenteDesde: string) => {
  const nueva = { ...altaDeTrabajador(destino, { condicion: { puestoId } }).condicion, vigenteDesde };
  const ruta = `/api/planilla/trabajadores/${origen.trabajadorId}/condiciones`;
  const respuesta = await cuenta.propietario.post(ruta, nueva);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

/** La novedad se paga una sola vez, en la planilla indicada. */
async function pagadaUnaVez({ ids }: Caso, planillaId: string): Promise<void> {
  const lineas = await lineasDeLasNovedades(ids);
  expect(lineas.map(({ novedad }) => novedad).sort()).toEqual([...ids].sort());
  expect(new Set(lineas.map(({ planilla }) => planilla))).toEqual(new Set([planillaId]));
}

/** Un compañero en el grupo, con un día trabajado, para que su planilla siga teniendo a quién calcular. */
async function otraPersonaEn(escenario: EscenarioDePlanilla, planillaId: string, n: number): Promise<void> {
  const terceroId = await nuevaPersona(cuenta);
  const alta = altaDeTrabajador({ ...escenario, terceroId }, { condicion: { puestoId } });
  const registrada = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  const trabajadorId = registrada.cuerpo.trabajador.id as string;
  const novedades = [novedadDeDias({ ...escenario, trabajadorId }, diaDe(n, 1))];
  const dias = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades });
  expect(dias.estado, JSON.stringify(dias.cuerpo)).toBeLessThan(300);
}

let semanaLibre = 4;
const otraSemana = () => (semanaLibre += 3);

describe.each(['condonacion', 'reintegro'] as const)('una %s pendiente y un cambio de grupo', (tipo) => {
  it.each([
    ['al inicio del período', 0],
    ['a mitad del período, el día de la novedad', 2],
  ])('%s: la toma el grupo nuevo', async (_nombre, dia) => {
    const n = otraSemana();
    const caso = await preparar(tipo, n);

    await cambiarDeGrupo(caso, diaDe(n, dia));
    const planilla = (await crearPlanillaDeLaSemana(cuenta, caso.destino, n)).id;
    await calcularYAprobar(planilla);

    const novedades = await novedadesDe(caso.origen.trabajadorId);
    expect(new Set(novedades.map(({ grupo }) => grupo))).toEqual(new Set([caso.destino.grupoDePagoId]));
    expect(new Set(novedades.map(({ fecha }) => fecha))).toEqual(new Set([diaDe(n, 2)]));
    await pagadaUnaVez(caso, planilla);
    const vista = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla}`);
    expect(vista.cuerpo.totalReintegros).toBe(tipo === 'reintegro' ? '20.00' : '0.00');
  });

  it('a mitad del período, después de la novedad: la sigue pagando el grupo de esa fecha', async () => {
    const n = otraSemana();
    const caso = await preparar(tipo, n);

    await cambiarDeGrupo(caso, diaDe(n, 3));
    const planilla = (await crearPlanillaDeLaSemana(cuenta, caso.origen, n)).id;
    await calcularYAprobar(planilla);

    await pagadaUnaVez(caso, planilla);
  });

  it('con la planilla ya calculada: pide volver a calcularla, dice de quién es y la paga el grupo nuevo', async () => {
    const n = otraSemana();
    const caso = await preparar(tipo, n);
    const vieja = (await crearPlanillaDeLaSemana(cuenta, caso.origen, n)).id;
    await otraPersonaEn(caso.origen, vieja, n);
    await calcular(vieja);

    await cambiarDeGrupo(caso, diaDe(n, 0));
    const rechazada = await pedirAprobacion(vieja);
    const nueva = (await crearPlanillaDeLaSemana(cuenta, caso.destino, n)).id;
    await calcularYAprobar(nueva);

    expect(rechazada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    expect(rechazada.cuerpo.error.mensaje).toContain('La condonación o el reintegro de');
    // La planilla del grupo anterior, al recalcularse, ya no la tiene.
    await calcular(vieja);
    await pagadaUnaVez(caso, nueva);
  });

  it('con el período del grupo nuevo ya aprobado: pasa al día siguiente y la paga la siguiente ordinaria', async () => {
    const n = otraSemana();
    const caso = await preparar(tipo, n);
    await calcularYAprobar(await planillaConDias(cuenta, { escenario: caso.destino, semana: n }));

    await cambiarDeGrupo(caso, diaDe(n, 0));
    const siguiente = (await crearPlanillaDeLaSemana(cuenta, caso.destino, n + 1)).id;
    await calcularYAprobar(siguiente);

    const novedades = await novedadesDe(caso.origen.trabajadorId);
    expect(new Set(novedades.map(({ fecha }) => fecha))).toEqual(new Set([diaDe(n + 1, 0)]));
    await pagadaUnaVez(caso, siguiente);
  });
});

describe('las líneas de la condonación en el recibo', () => {
  it('no se ajustan; otra línea del mismo recibo sí, y el par queda entero', async () => {
    const n = otraSemana();
    const caso = await preparar('condonacion', n);
    const planilla = (await planillaConDias(cuenta, { escenario: caso.origen, semana: n })) as string;
    await calcular(planilla);
    const [recibo] = await recibosDe(cuenta.propietario, planilla);
    const conId = recibo as unknown as { id: string; lineas: Array<{ id: string; naturaleza: string; monto: string }> };
    const lineaDe = (naturaleza: string) => conId.lineas.find((linea) => linea.naturaleza === naturaleza)!;
    const ajustar = (naturaleza: string, monto: string) =>
      cuenta.propietario.patch(
        `${RUTA_DE_PLANILLAS}/${planilla}/recibos/${conId.id}/lineas/${lineaDe(naturaleza).id}`,
        {
          monto,
          motivo: 'Corrección de la prueba',
        },
      );

    for (const naturaleza of ['condonacion_de_deuda', 'condonacion_aplicada']) {
      const rechazado = await ajustar(naturaleza, '0.00');
      expect(rechazado.cuerpo.error.codigo, JSON.stringify(rechazado.cuerpo)).toBe('linea_no_ajustable');
    }
    const ajustado = await ajustar('salario_ordinario', '600.00');

    expect(ajustado.estado, JSON.stringify(ajustado.cuerpo)).toBeLessThan(300);
    const [despues] = await recibosDe(cuenta.propietario, planilla);
    const par = despues!.lineas.filter((linea) => linea.naturaleza.startsWith('condonacion'));
    expect(par.map((linea) => linea.monto)).toEqual(['100.00', '100.00']);
  });
});
