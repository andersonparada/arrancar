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
  semana,
  type EscenarioDePlanilla,
  apagarElComplemento,
} from './planilla-planillas.soporte.js';

/**
 * Casos de referencia del cálculo de punta a punta (jornal de Q110, sin IGSS, bonificación de Q250 al mes) y los topes del
 * mes entre planillas, la complementaria y el alcance de quien calcula. Cada prueba usa su propia semana (o su propio grupo).
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];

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
    nombre: 'Referencia',
    usuario: 'propietarioreferencia',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await apagarElComplemento(entorno, cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De referencia',
    permisos: [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

/** Registra `cuantos` días seguidos de jornal desde el lunes de la semana `n` en la planilla indicada. */
async function registrarDias(planillaId: string, datos: { n: number; cuantos: number; desde?: number }) {
  const lunes = new Date(`${semana(datos.n).desde}T00:00:00Z`).getTime();
  const novedades = Array.from({ length: datos.cuantos }, (_, i) =>
    novedadDeDias(escenario, new Date(lunes + ((datos.desde ?? 0) + i) * 86_400_000).toISOString().slice(0, 10)),
  );
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades });
  if (respuesta.estado !== 201) throw new Error(`Novedades: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
}

/** Crea la planilla de la semana `n`, le registra los días y la calcula; devuelve su id y su único recibo. */
async function calculada(n: number, cuantos: number) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  await registrarDias(planilla.id, { n, cuantos });
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo;
  return { id: planilla.id, recibo };
}

async function ajustarBonificacion(
  planillaId: string,
  recibo: { id: string; lineas: { id: string; codigo: string }[] },
  monto: string,
) {
  const linea = recibo.lineas.find(({ codigo }) => codigo === 'BONIF_INCENTIVO')!;
  const respuesta = await cuenta.propietario.patch(
    `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${linea.id}`,
    { monto, motivo: 'Para probar el tope del mes' },
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** La suma en quetzales de las líneas del concepto (el jornal lleva una línea por día), o `sin línea`. */
function montoDe(recibo: { lineas: { codigo: string; monto: string }[] }, codigo: string): string {
  const lineas = recibo.lineas.filter((linea) => linea.codigo === codigo);
  if (lineas.length === 0) return 'sin línea';
  return (lineas.reduce((suma, { monto }) => suma + Math.round(Number(monto) * 100), 0) / 100).toFixed(2);
}

describe('caso de referencia: una semana de jornal', () => {
  it('cinco días: jornal Q550.00, séptimo Q91.67 y bonificación de 5.83 días (Q48.61)', async () => {
    const { recibo } = await calculada(5, 5);

    expect(montoDe(recibo, 'JORNAL')).toBe('550.00');
    expect(montoDe(recibo, 'SEPTIMO')).toBe('91.67');
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe('48.61');
    expect(recibo.diasPagados).toBe('5.83');
    expect(recibo.devengado).toBe('690.28');
    expect(recibo.neto).toBe('690.28');
  });
});

describe('topes del mes entre planillas (aplicadoEnElMes)', () => {
  it('la bonificación de la cuarta semana de marzo se limita a lo que falta de los Q250 del mes', async () => {
    const recibos = [];
    for (const n of [0, 1, 2, 3]) {
      const { id, recibo } = await calculada(n, 7);
      recibos.push(recibo);
      // Siete fechas son Q58.33 (BONI-1): se ajusta la primera para que las tres sumen Q200.01 y la cuarta tope.
      if (n === 0) await ajustarBonificacion(id, recibo, '83.35');
    }

    expect(recibos.slice(0, 3).map((r) => montoDe(r, 'BONIF_INCENTIVO'))).toEqual(['58.33', '58.33', '58.33']);
    expect(montoDe(recibos[3], 'BONIF_INCENTIVO')).toBe('49.99');
    expect(recibos[3].devengado).toBe('929.99');
    expect(recibos[0].diasPagados).toBe('7.00');
  });

  it('recalcular una planilla no cuenta sus propios recibos como lo aplicado del mes', async () => {
    const { id } = await calculada(7, 5);

    const otra = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});

    expect(otra.estado).toBe(200);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo;
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe('48.61');
  });
});

describe('planilla complementaria (§3.7: solo lo que faltó)', () => {
  it('paga el día olvidado y la diferencia del séptimo y de su bonificación contra lo que pagó la ordinaria', async () => {
    const original = await calculada(6, 5);
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${original.id}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const complementaria = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/complementaria`, {});
    await registrarDias(complementaria.cuerpo.id, { n: 6, cuantos: 1, desde: 5 });

    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${complementaria.cuerpo.id}/calcular`, {});

    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${complementaria.cuerpo.id}/recibos`)).cuerpo;
    expect(montoDe(recibo, 'JORNAL')).toBe('110.00');
    expect(montoDe(recibo, 'SEPTIMO')).toBe('18.33');
    expect(recibo.diasPagados).toBe('1.17');
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe('9.72');
    expect(recibo.devengado).toBe('138.05');
  });
});

describe('dos complementarias del mismo período (no pagar dos veces el séptimo)', () => {
  it('no permite otra mientras la primera no esté aprobada, y sí después de aprobarla', async () => {
    const original = await calculada(9, 5);
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${original.id}/aprobar`, MOTIVO);
    const primera = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/complementaria`, {});
    await registrarDias(primera.cuerpo.id, { n: 9, cuantos: 1, desde: 5 });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${primera.cuerpo.id}/calcular`, {});

    const segunda = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/complementaria`, {});
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${primera.cuerpo.id}/aprobar`, MOTIVO);
    const despues = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/complementaria`, {});

    expect(segunda.estado).toBe(422);
    expect(segunda.cuerpo.error.codigo).toBe('complementaria_pendiente');
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(despues.estado).toBe(201);
  });
});

describe('la complementaria y su original (PL-6)', () => {
  it('no se anula la ordinaria mientras su complementaria está sin aprobar', async () => {
    const original = await calculada(10, 5);
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${original.id}/aprobar`, MOTIVO);
    const complementaria = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/complementaria`, {});

    const anulada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${original.id}/anular`, {
      motivo: 'Se pagó con otra planilla',
    });

    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('ordinaria_con_complementaria_pendiente');
    expect(complementaria.estado).toBe(201);
  });
});

describe('concurrencia (§3.7)', () => {
  it('dos cálculos a la vez de la misma planilla se turnan: ninguno falla y queda un solo recibo', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 8);
    await registrarDias(planilla.id, { n: 8, cuantos: 5 });
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;

    const respuestas = await Promise.all([1, 2, 3].map(() => cuenta.propietario.post(`${ruta}/calcular`, {})));

    expect(respuestas.map((r) => r.estado)).toEqual([200, 200, 200]);
    const recibos = (await cuenta.propietario.get(`${ruta}/recibos`)).cuerpo;
    expect(recibos).toHaveLength(1);
  });
});
