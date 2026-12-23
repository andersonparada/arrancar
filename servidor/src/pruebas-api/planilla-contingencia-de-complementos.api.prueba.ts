import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * El reporte de contingencia cuando otra planilla toma novedades de una fecha que quedó sin completar (PL-DIA-2b): la
 * complementaria la vuelve a calcular y el finiquito no. Un jornal de Q100 en actividad agrícola, con el mínimo de 2026 de
 * Q124.64.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contingencia de complementos',
    usuario: 'propietariocontingencia',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '100' });
  // Sin provisión de indemnización no hace falta cargar su porcentaje, que no viene en la semilla.
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const provision = await entorno.soporte.put('/api/configuracion/planilla.provisiones.indemnizacion', {
    nivel: 'empresa',
    valor: 'ninguna',
    motivo: 'La prueba no provisiona',
  });
  if (provision.estado !== 204) throw new Error(`Provisión: ${provision.estado} ${JSON.stringify(provision.cuerpo)}`);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De contingencia',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
    ],
  });
});

const fijar = async (valor: string) => {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const respuesta = await entorno.soporte.put('/api/configuracion/planilla.minimo.complemento', {
    nivel: 'empresa',
    valor,
    motivo: 'Lo decidió la empresa',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
};

async function registrarYCalcular(planillaId: string, novedades: object[]): Promise<void> {
  const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}`;
  const registro = await cuenta.propietario.post(`${ruta}/novedades`, { novedades });
  expect(registro.estado, JSON.stringify(registro.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}

describe('la contingencia toma lo que dijo la última planilla que calculó cada fecha', () => {
  /** Los días sin completar que la contingencia muestra de esa semana: `[aviso, monto]`. */
  async function contingenciaDe(numero: number): Promise<[string, string][]> {
    const { desde, hasta } = semana(numero);
    const reporte = await cuenta.propietario.get(
      `/api/planilla/reportes/contingencia-laboral?desde=${desde}&hasta=${hasta}`,
    );
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    return (reporte.cuerpo.filas as { aviso: string; monto: string }[])
      .filter(({ aviso }) => aviso === 'complemento_no_pagado')
      .map(({ aviso, monto }) => [aviso, monto]);
  }

  async function aprobarConMotivo(planillaId: string): Promise<void> {
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`;
    const respuesta = await aprobador.post(ruta, { motivoBajoMinimo: 'La empresa no completa todavía' });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  }

  /** La ordinaria de la semana con el complemento apagado, aprobada con ese jornal el primer día. */
  async function ordinariaSinCompletar(numero: number, cantidad: string): Promise<string> {
    await fijar('apagado');
    const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, numero)).id;
    await registrarYCalcular(planillaId, [novedadDeDias(escenario, semana(numero).desde, cantidad)]);
    await aprobarConMotivo(planillaId);
    return planillaId;
  }

  async function complementaria(ordinariaId: string, registrar: (planillaId: string) => Promise<unknown>) {
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinariaId}/complementaria`, {});
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await registrar(creada.cuerpo.id);
    await aprobarConMotivo(creada.cuerpo.id);
  }

  const otroMedioDia = (numero: number) => (planillaId: string) =>
    registrarYCalcular(planillaId, [novedadDeDias(escenario, semana(numero).desde, '0.5')]);

  /** Una tarea olvidada: una unidad de un concepto de salario ordinario a ese precio. */
  const tareaOlvidada = (numero: number, precio: string) => async (planillaId: string) => {
    const concepto = await cuenta.propietario.post('/api/planilla/conceptos', {
      codigo: `TAREA_${numero}`,
      nombre: `Tarea ${numero}`,
      nombreEnRecibo: null,
      tipo: 'ingreso',
      naturaleza: 'salario_ordinario',
      formaDeCalculo: 'por_unidad',
      referenciaDeProductividad: null,
      valor: precio,
      proporcional: false,
      baseDePorcentaje: null,
      conceptosBaseIds: [],
      unidad: 'tarea',
      ordenEnRecibo: 510,
      imprimir: true,
      activo: true,
    });
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    const tarea = {
      ...novedadDeDias(escenario, semana(numero).desde),
      clase: 'unidades',
      conceptoId: concepto.cuerpo.id,
    };
    await registrarYCalcular(planillaId, [tarea]);
  };
  it('si la complementaria vuelve a avisar, la fecha cuenta una sola vez y con su cifra', async () => {
    const ordinariaId = await ordinariaSinCompletar(0, '0.5');
    expect(await contingenciaDe(0)).toEqual([['complemento_no_pagado', '12.32']]);

    await complementaria(ordinariaId, otroMedioDia(0));

    expect(await contingenciaDe(0)).toEqual([['complemento_no_pagado', '24.64']]);
  });

  it('si lo ganado después completa el día, la fecha sale del reporte', async () => {
    const ordinariaId = await ordinariaSinCompletar(1, '1');

    // Q100.00 del jornal y Q30.00 de la tarea: Q130.00, sobre el mínimo de Q124.64.
    await complementaria(ordinariaId, tareaOlvidada(1, '30'));

    expect(await contingenciaDe(1)).toEqual([]);
  });

  it('si la complementaria paga el resto del complemento, tampoco queda pendiente', async () => {
    const ordinariaId = await ordinariaSinCompletar(2, '1');
    await fijar('todos');

    // Sube lo ganado a Q120.00 y paga Q4.64 de complemento: menos que los Q24.64 que avisó la ordinaria.
    await complementaria(ordinariaId, tareaOlvidada(2, '20'));

    expect(await contingenciaDe(2)).toEqual([]);
  });

  /** La persona termina en `fin` y su finiquito toma un bono de monto con esa fecha, calculado y aprobado. */
  async function finiquitoConBono(fin: string): Promise<void> {
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: fin,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBeLessThan(300);
    const creado = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: fin,
      hasta: fin,
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    const { trabajadorId, conceptos } = escenario;
    const bono = { trabajadorId, fecha: fin, clase: 'monto', conceptoId: conceptos.bono, monto: '25' };
    await registrarYCalcular(creado.cuerpo.id, [bono]);
    await aprobarConMotivo(creado.cuerpo.id);
    const tomadas = await comoPropietario(`select id from planilla.novedades where planilla_id = $1`, [
      creado.cuerpo.id,
    ]);
    expect(tomadas).toHaveLength(1);
  }

  // Va de última: termina la relación de la persona del escenario.
  it('si el finiquito toma un monto de la fecha, la deuda sigue: no vuelve a calcular el día', async () => {
    await ordinariaSinCompletar(3, '1');
    expect(await contingenciaDe(3)).toEqual([['complemento_no_pagado', '24.64']]);

    await finiquitoConBono(semana(3).desde);

    expect(await contingenciaDe(3)).toEqual([['complemento_no_pagado', '24.64']]);
  });
});
