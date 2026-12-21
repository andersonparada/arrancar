/**
 * PL-12, contingencia laboral: los avisos salen de las reglas del dominio (contrato, terminación y finiquito) y respetan
 * la configuración: `contrato_verbal_dias_max`, `finiquito.dias_para_pagar`, `finiquito.habilitado` y la naturaleza.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERIODO_DE_CONTINGENCIA,
  RUTA_DE_CONTINGENCIA,
  altaDePersona,
  puestoDeOficina,
  terminarPersona,
  type PersonaDePrueba,
} from './planilla-reportes-contingencia.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de contingencia';

interface Fila {
  aviso: string;
  naturaleza: string;
  trabajador: string | null;
  detalle: string;
}

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let jornalero: PersonaDePrueba;
let oficinista: PersonaDePrueba;
let despedido: PersonaDePrueba;
let finDePlazo: PersonaDePrueba;
let madre: PersonaDePrueba;
let delAnioPasado: PersonaDePrueba;
let reciente: PersonaDePrueba;
let oficina: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contingencia',
    usuario: 'propietariocontingencia',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  oficina = await puestoDeOficina(cuenta);
  jornalero = { trabajadorId: escenario.trabajadorId, nombre: await nombreDe(escenario.terceroId) };
  const plazo = { tipoDeContrato: 'plazo_fijo', modalidadDelPlazo: 'fecha', fechaDeFinEstimada: '2026-09-30' };
  oficinista = await altaDePersona(cuenta, {
    escenario,
    puestoId: oficina,
    cambios: { relacion: { fechaDeInicio: '2026-01-05', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } },
  });
  despedido = await altaDePersona(cuenta, {
    escenario,
    cambios: { relacion: { fechaDeInicio: '2026-02-02', ...plazo } },
  });
  finDePlazo = await altaDePersona(cuenta, {
    escenario,
    puestoId: oficina,
    cambios: { relacion: { fechaDeInicio: '2026-02-02', ...plazo, fechaDeFinEstimada: '2026-06-30' } },
  });
  madre = await altaDePersona(cuenta, { escenario, cambios: { trabajador: { esMadre: true, sexo: 'F' } } });
  delAnioPasado = await altaDePersona(cuenta, {
    escenario,
    cambios: { relacion: { fechaDeInicio: '2025-02-03', fechaDeFinEstimada: '2025-12-31' } },
  });
  reciente = await altaDePersona(cuenta, {
    escenario,
    cambios: { relacion: { fechaDeInicio: '2026-11-02', fechaDeFinEstimada: '2027-03-31' } },
  });
  await terminarPersona(cuenta, { persona: despedido, fechaDeFin: '2026-06-30', causaDeFin: 'despido_injustificado' });
  await terminarPersona(cuenta, { persona: finDePlazo, fechaDeFin: '2026-06-30', causaDeFin: 'fin_de_plazo_u_obra' });
  await terminarPersona(cuenta, { persona: madre, fechaDeFin: '2026-07-15', causaDeFin: 'renuncia' });
  await terminarPersona(cuenta, { persona: delAnioPasado, fechaDeFin: '2025-08-29', causaDeFin: 'renuncia' });
  await terminarPersona(cuenta, { persona: reciente, fechaDeFin: '2026-12-10', causaDeFin: 'renuncia' });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

async function nombreDe(terceroId: string): Promise<string> {
  const [fila] = await comoPropietario<{ nombre: string }>(
    `select nombre_mostrar as nombre from terceros.terceros where id = $1`,
    [terceroId],
  );
  return fila!.nombre;
}

const leerFilas = async (periodo = PERIODO_DE_CONTINGENCIA): Promise<Fila[]> => {
  const respuesta = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${periodo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas as Fila[];
};
const avisosDe = (filas: Fila[], persona: PersonaDePrueba) =>
  filas.filter(({ trabajador }) => trabajador === persona.nombre).flatMap(({ aviso }) => aviso.split(', '));
const filaDe = (filas: Fila[], persona: PersonaDePrueba, aviso: string) =>
  filas.find((fila) => fila.trabajador === persona.nombre && fila.aviso.split(', ').includes(aviso));

describe('avisos del contrato', () => {
  it('el jornalero agrícola con contrato verbal no sale; el oficinista con contrato verbal de más de 60 días sí', async () => {
    const filas = await leerFilas();

    expect(avisosDe(filas, jornalero)).not.toContain('contrato_verbal_no_permitido');
    expect(filas.map(({ aviso }) => aviso)).not.toContain('sin_contrato_escrito');
    expect(filaDe(filas, oficinista, 'contrato_verbal_no_permitido')).toMatchObject({ naturaleza: 'posible' });
  });

  it('la relación abierta que pasó su fecha estimada y no tiene actividad avisa', async () => {
    const filas = await leerFilas();

    expect(avisosDe(filas, jornalero)).toEqual(expect.arrayContaining(['relacion_vencida', 'relacion_sin_actividad']));
    expect(avisosDe(filas, oficinista)).not.toContain('relacion_sin_actividad');
  });
});

describe('avisos de la terminación', () => {
  it('el despido injustificado de un contrato a plazo, antes del plazo, lleva los dos códigos en una sola fila', async () => {
    const filas = await leerFilas();
    const fila = filas.find(({ trabajador, aviso }) => trabajador === despedido.nombre && aviso.includes('plazo'));

    expect(fila?.aviso.split(', ').sort()).toEqual(['indemnizacion_fuera_del_sistema', 'terminacion_antes_del_plazo']);
    expect(fila?.naturaleza).toBe('obligacion');
  });

  it('el fin de plazo de un contrato con posible contrato indefinido lleva indemnización', async () => {
    const filas = await leerFilas();

    expect(avisosDe(filas, finDePlazo)).toContain('indemnizacion_fuera_del_sistema');
  });

  it('la terminación de una madre avisa la posible inamovilidad', async () => {
    const filas = await leerFilas();

    expect(filaDe(filas, madre, 'terminacion_con_posible_inamovilidad')).toMatchObject({ naturaleza: 'posible' });
  });
});

describe('relaciones terminadas sin finiquito', () => {
  it('una relación terminada el año pasado y nunca liquidada sale en el reporte de este año, con sus meses', async () => {
    const filas = await leerFilas('?desde=2026-11-01&hasta=2026-12-14');
    const fila = filaDe(filas, delAnioPasado, 'relacion_terminada_sin_finiquito');

    expect(fila).toMatchObject({ naturaleza: 'obligacion' });
    expect(fila?.detalle).toMatch(/Terminó hace 15 meses/);
  });

  it('respeta planilla.finiquito.dias_para_pagar: con 5 días, la relación de hace 4 días todavía no sale', async () => {
    expect(filaDe(await leerFilas(), reciente, 'relacion_terminada_sin_finiquito')).toBeDefined();
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.finiquito.dias_para_pagar', valor: 5 });
    const conMargen = await leerFilas();
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.finiquito.dias_para_pagar',
      valor: null,
    });

    expect(filaDe(conMargen, reciente, 'relacion_terminada_sin_finiquito')).toBeUndefined();
    expect(filaDe(conMargen, delAnioPasado, 'relacion_terminada_sin_finiquito')?.detalle).toContain('salarios caídos');
  });

  it('con la liquidación fuera de Arrancar sale con el texto de §23.4.6', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.finiquito.habilitado', valor: false });
    const filas = await leerFilas();
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.finiquito.habilitado', valor: null });

    expect(filaDe(filas, delAnioPasado, 'relacion_terminada_sin_finiquito')?.detalle).toContain(
      'La liquidación se hace fuera de Arrancar; guarde la constancia firmada.',
    );
    expect(filaDe(await leerFilas(), delAnioPasado, 'relacion_terminada_sin_finiquito')?.detalle).not.toContain(
      'fuera de Arrancar',
    );
  });
});

describe('naturaleza de los avisos', () => {
  it('es la sugerida y la empresa la puede cambiar, con motivo', async () => {
    const clave = 'planilla.contingencia.naturaleza_de_avisos';
    const sugerida = filaDe(await leerFilas(), jornalero, 'relacion_vencida');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor: { relacion_vencida: 'obligacion' } });
    const cambiada = filaDe(await leerFilas(), jornalero, 'relacion_vencida');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor: null });

    expect(sugerida?.naturaleza).toBe('posible');
    expect(cambiada?.naturaleza).toBe('obligacion');
  });

  it('el reporte dice que la clasificación es sugerida y debe confirmarla el contador', async () => {
    const respuesta = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`);

    expect(respuesta.cuerpo.notas.join(' ')).toContain('confírmela con su contador');
  });
});
