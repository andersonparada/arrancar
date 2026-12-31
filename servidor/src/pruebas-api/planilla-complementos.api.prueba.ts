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
} from './planilla-planillas.soporte.js';

/**
 * El complemento al salario mínimo de punta a punta (PL-DIA-2a): un jornal de Q100 en actividad agrícola, con el mínimo de
 * 2026 de Q124.64. Las cifras de cada caso del diseño se prueban en el dominio; aquí, lo que se guarda y lo que se paga
 * después.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;

const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
const CLAVE = '/api/configuracion/planilla.minimo.complemento';
const FUENTE = 'Acuerdo de prueba';

const quitarCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);

beforeAll(async () => {
  await quitarCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Complementos',
    usuario: 'propietariocomplementos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '100' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De complementos',
    permisos: [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De complementos',
    permisos: PERMISOS_BASE,
  });
});

afterAll(quitarCifra);

interface Linea {
  id: string;
  codigo: string;
  monto: string | null;
  cantidad: string | null;
  fecha: string | null;
  tiempoPerdido: string | null;
}

interface Recibo {
  id: string;
  lineas: Linea[];
  avisos: { codigo: string; detalle?: string; monto?: string }[];
  baseIndemnizacion: string;
  baseOrdinaria: string;
  devengado: string;
}

const reciboDe = async (planillaId: string, cliente: ClienteApi = cuenta.propietario): Promise<Recibo> =>
  (await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];

const complementos = (recibo: Recibo) =>
  recibo.lineas.filter(({ codigo }) => codigo === 'COMPL_MINIMO').map(({ fecha, monto }) => [fecha, monto]);

async function registrarYCalcular(planillaId: string, dias: [string, string][]): Promise<Recibo> {
  const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}`;
  const novedades = dias.map(([fecha, cantidad]) => novedadDeDias(escenario, fecha, cantidad));
  const registro = await cuenta.propietario.post(`${ruta}/novedades`, { novedades });
  expect(registro.estado, JSON.stringify(registro.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  return reciboDe(planillaId);
}

const aprobar = async (planillaId: string) => {
  const respuesta = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const fijar = async (valor: string) => {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  return entorno.soporte.put(CLAVE, { nivel: 'empresa', valor, motivo: 'Lo decidió la empresa' });
};

describe('complemento al salario mínimo por API', () => {
  let ordinaria: string;

  it('completa cada día hasta el mínimo y lo suma a las bases', async () => {
    ordinaria = (await crearPlanillaDeLaSemana(cuenta, escenario, 0)).id;
    const { desde } = semana(0);

    const recibo = await registrarYCalcular(ordinaria, [
      [desde, '1'],
      ['2026-03-03', '0.5'],
    ]);

    expect(complementos(recibo)).toEqual([
      [desde, '24.64'],
      ['2026-03-03', '12.32'],
    ]);
    expect(recibo.avisos.map(({ codigo }) => codigo)).not.toContain('salario_bajo_el_minimo');
    // Jornales Q150.00, complementos Q36.96 y el séptimo sobre los dos: Q31.16.
    expect([recibo.baseOrdinaria, recibo.baseIndemnizacion]).toEqual(['218.12', '218.12']);
  });

  it('las líneas iguales salen por fecha, aunque la base las devuelva en otro orden', async () => {
    // Reescribir la del primer día la deja físicamente al final, que es como una boleta reimpresa salía en otro orden.
    await comoPropietario(
      `update planilla.lineas_de_recibo l set actualizado_en = now() from planilla.recibos r
         where r.id = l.recibo_id and r.planilla_id = $1 and l.cantidad = 1`,
      [ordinaria],
    );

    const jornales = (await reciboDe(ordinaria)).lineas.filter(({ codigo }) => codigo === 'JORNAL');

    expect(jornales.map(({ cantidad }) => cantidad)).toEqual(['1.00', '0.50']);
  });

  it('quien no ve montos ve la fecha del complemento, no la cifra', async () => {
    const recibo = await reciboDe(ordinaria, sinMontos);

    expect(complementos(recibo)).toEqual([
      ['2026-03-02', null],
      ['2026-03-03', null],
    ]);
  });

  it('la complementaria paga solo la diferencia del complemento de un día ya pagado', async () => {
    await aprobar(ordinaria);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    const recibo = await registrarYCalcular(creada.cuerpo.id, [['2026-03-03', '0.5']]);

    // El día entero completa Q24.64; ya se habían pagado Q12.32.
    expect(complementos(recibo)).toEqual([['2026-03-03', '12.32']]);
  });

  it('apagarlo exige el motivo, deja de completar y no cambia lo aprobado', async () => {
    const aprobado = await reciboDe(ordinaria);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const sinMotivo = await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: 'apagado' });
    const fijado = await fijar('apagado');
    const otra = (await crearPlanillaDeLaSemana(cuenta, escenario, 1)).id;

    const recibo = await registrarYCalcular(otra, [[semana(1).desde, '1']]);

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(fijado.estado, JSON.stringify(fijado.cuerpo)).toBe(204);
    expect(complementos(recibo)).toEqual([]);
    expect(recibo.avisos.map(({ codigo }) => codigo)).toContain('salario_bajo_el_minimo');
    expect(await reciboDe(ordinaria)).toEqual(aprobado);
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where empresa_id = $1 and recurso = 'planilla.configuracion'`,
      [cuenta.empresaId],
    );
    expect(rastro.map(({ accion }) => accion)).toContain('configurar');
  });

  it('lo que quedó sin pagar pide motivo al aprobar y queda en la contingencia, con la cifra aparte', async () => {
    const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 2)).id;
    const recibo = await registrarYCalcular(planillaId, [[semana(2).desde, '1']]);
    // Sin el aviso del promedio, el motivo lo pide solo el día sin completar.
    await comoPropietario(
      `update planilla.recibos set avisos = (select coalesce(jsonb_agg(a), '[]'::jsonb) from jsonb_array_elements(avisos) a
         where a->>'codigo' <> 'salario_bajo_el_minimo') where planilla_id = $1`,
      [planillaId],
    );
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}`;

    const ficha = await aprobador.get(`${ruta}/cambios-desde-la-ultima`);
    const sinMotivo = await aprobador.post(`${ruta}/aprobar`, {});
    const conMotivo = await aprobador.post(`${ruta}/aprobar`, { motivoBajoMinimo: 'La empresa no completa todavía' });
    const reporte = await cuenta.propietario.get(
      `/api/planilla/reportes/contingencia-laboral?desde=2026-01-01&hasta=2026-12-14`,
    );

    expect(recibo.avisos).toContainEqual({ codigo: 'complemento_no_pagado', detalle: semana(2).desde, monto: '24.64' });
    expect((await reciboDe(planillaId, sinMontos)).avisos).toContainEqual({
      codigo: 'complemento_no_pagado',
      detalle: semana(2).desde,
    });
    expect(ficha.cuerpo.recibosBajoElMinimo).toBe(1);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_bajo_minimo_requerido');
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    expect(reporte.cuerpo.filas).toContainEqual(
      expect.objectContaining({ aviso: 'complemento_no_pagado', naturaleza: 'obligacion', monto: '24.64' }),
    );
  });

  it('ajustar a mano el complemento no deja más tiempo perdido que su monto', async () => {
    const creada = (await crearPlanillaDeLaSemana(cuenta, escenario, 3)).id;
    await fijar('todos');
    const recibo = await registrarYCalcular(creada, [[semana(3).desde, '1']]);
    const linea = recibo.lineas.find(({ codigo }) => codigo === 'COMPL_MINIMO')!;
    // El tiempo perdido solo nace de El día de la cuadrilla, que todavía no existe: se pone a mano en la línea.
    await comoPropietario(`update planilla.lineas_de_recibo set tiempo_perdido = 20 where id = $1`, [linea.id]);

    const ajuste = await cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${creada}/recibos/${recibo.id}/lineas/${linea.id}`,
      { monto: '5.00', motivo: 'Se acordó completar menos' },
    );

    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    expect(ajuste.cuerpo.lineas).toContainEqual(
      expect.objectContaining({ codigo: 'COMPL_MINIMO', monto: '5.00', tiempoPerdido: '5.00' }),
    );
  });
});
