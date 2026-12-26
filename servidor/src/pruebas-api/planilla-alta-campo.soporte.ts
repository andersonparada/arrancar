import { expect } from 'vitest';
import { enLaSiembra, type EscenarioConSiembra } from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

/** Lo de Planilla que la Oficina de la finca necesita aquí; la aplicación y sus pruebas no leen la demo. */
export const DE_LA_OFICINA = [
  'planilla.labores.ver',
  'planilla.labores.crear',
  'planilla.precios-de-labor.ver',
  'planilla.precios-de-labor.crear',
  'planilla.dias-de-cuadrilla.ver',
  'planilla.dias-de-cuadrilla.crear',
  'planilla.dias-de-cuadrilla.editar',
  'planilla.planillas.ver',
  'planilla.planillas.calcular',
  'planilla.grupos-de-pago.ver',
  'planilla.grupos-de-pago.ver-todos',
  'planilla.trabajadores.ver',
  'planilla.montos.ver',
];

export const cuerpoDeLabor = (nombre: string, cambios: Record<string, unknown> = {}) => ({
  nombre,
  destinoDelCosto: null,
  actividad: 'agricola',
  ...cambios,
});

export async function creado(cliente: ClienteApi, ruta: string, cuerpo: unknown) {
  const respuesta = await cliente.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

export async function anotar(
  e: EscenarioConSiembra,
  fecha: string,
  { personas, tarjetas }: { personas: string[]; tarjetas: unknown[] },
): Promise<string> {
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha, tarjetas },
    personas: personas.map((id) => dias.presente(id)),
  });
  return (await creado(e.cuenta.propietario, dias.RUTA_DE_DIAS, cuerpo)).diaId as string;
}

/**
 * El viernes anterior vinieron todos; en la semana, el miércoles queda en blanco y a `fuera` no se le anota nada.
 * Devuelve el día del lunes, con su labor en la siembra.
 */
export async function anotarLaSemana(e: EscenarioConSiembra, formaId: string, fuera: string): Promise<string> {
  const losDemas = e.gente.filter((id) => id !== fuera);
  const lugar = enLaSiembra(e.cicloId, e.lotes[0]);
  const sinSiembra = (personas: string[]) => dias.tarjeta(e.formas.porDia, personas);
  await anotar(e, '2026-05-08', { personas: e.gente, tarjetas: [sinSiembra(e.gente)] });
  const enLaSiembraDelLunes = [dias.tarjeta(formaId, losDemas, { lugar })];
  const lunes = await anotar(e, '2026-05-11', { personas: losDemas, tarjetas: enLaSiembraDelLunes });
  for (const fecha of ['2026-05-12', '2026-05-14', '2026-05-15']) {
    await anotar(e, fecha, { personas: losDemas, tarjetas: [sinSiembra(losDemas)] });
  }
  return lunes;
}

/** La Oficina escribe horas extra del día que nadie anotó: ese día sigue sin pagarse y sin anotar. */
export const anotarHorasExtraDelMiercoles = (e: EscenarioConSiembra, planillaId: string, trabajadorId: string) =>
  creado(e.cuenta.propietario, `${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
    novedades: [
      {
        ...{ trabajadorId, fecha: '2026-05-13', clase: 'horas' },
        ...{ conceptoId: e.escenario.conceptos.horasExtra, cantidad: '2' },
      },
    ],
  });

export const cambiarLaCuadrilla = (e: EscenarioConSiembra, cambios: string) =>
  comoPropietario(`update planilla.cuadrillas set ${cambios} where id = $1`, [e.cuadrillaId]);

/** Otra cuadrilla propia igual a la del escenario, abierta desde la fecha que se diga. */
export async function abrirOtraCuadrilla(e: EscenarioConSiembra, desde: string): Promise<string> {
  const [otra] = await comoPropietario<{ id: string }>(
    `insert into planilla.cuadrillas (empresa_id, cuenta_id, nombre, clase, localidad_id, grupo_de_pago_id, puesto_id, vigente_desde)
     select empresa_id, cuenta_id, 'La que sigue', clase, localidad_id, grupo_de_pago_id, puesto_id, $2
     from planilla.cuadrillas where id = $1 returning id`,
    [e.cuadrillaId, desde],
  );
  return otra!.id;
}

export async function calcularLaPlanilla(e: EscenarioConSiembra, id: string): Promise<void> {
  const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}

export async function revisionDe(e: EscenarioConSiembra, id: string) {
  const respuesta = await e.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

/** El sábado de medio día de la empresa; devuelve cómo anularlo. */
export async function fijarElSabadoCorto(e: EscenarioConSiembra): Promise<() => Promise<void>> {
  const horario = { cuadrillaId: null, diaDeLaSemana: 6, modo: 'corto', horas: '4', vigenteDesde: '2026-01-01' };
  const ruta = '/api/planilla/horarios-cortos';
  const fijado = await creado(e.cuenta.propietario, ruta, { ...horario, motivo: 'Sábado de medio día' });
  return async () => {
    const motivo = 'Solo era la prueba';
    const anulado = await e.cuenta.propietario.post(`${ruta}/${fijado.id}/anular`, { motivo });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
  };
}

export const ponerDepartamento = (e: EscenarioConSiembra, departamento: string | null) =>
  comoPropietario('update empresas.localidades set departamento_codigo = $2, municipio_codigo = $3 where id = $1', [
    e.escenario.localidadId,
    departamento,
    departamento && '01',
  ]);

/** Lo que la planilla llevó al trabajo común de la finca (la bolsa). */
export async function cargadoALaBolsa(planillaId: string): Promise<number> {
  const [bolsa] = await comoPropietario<{ total: string }>(
    `select coalesce(sum(salarial), 0)::text as total from cultivos.costos_de_planilla
      where planilla_id = $1 and ciclo_id is null`,
    [planillaId],
  );
  return Number(bolsa!.total);
}

/** Un tipo de labor de Cultivos sin enlace, en el primer rubro. */
export async function crearTipoDeCultivos(e: EscenarioConSiembra, nombre: string): Promise<string> {
  const rubros = (await e.cuenta.propietario.get('/api/cultivos/rubros')).cuerpo as { id: string }[];
  const tipo = { nombre, rubroId: rubros[0]!.id, activo: true };
  const banderas = { aplicaInsumos: false, esCosecha: false, esTransformacion: false };
  return (await creado(e.cuenta.propietario, '/api/cultivos/tipos-de-labor', { ...tipo, ...banderas })).id;
}
