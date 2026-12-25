/**
 * CUADRE-12: con «De Cultivos», un trabajo anotado en Cultivos con sus jornales y otra vez en «El día de la cuadrilla» con
 * una labor sin destino (las que trae «Traer de Cultivos») queda dos veces en la contabilidad: el devengado de Cultivos y
 * la partida de la planilla. No pasa por la bolsa: se avisa al anotar el día.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearAprobador } from './planilla-cambio-de-grupo.soporte.js';
import { guardado } from './planilla-dias-corregir.soporte.js';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const FECHA = '2026-05-11';
const AVISO = 'jornales_ya_anotados_en_cultivos';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let numero: string;
let laborId: string;
let avisos: { codigo: string; mensaje?: string }[];
let planillaId: string;

async function contabilidadLista(): Promise<void> {
  const { propietario } = e.cuenta;
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '1', nombre: 'Todo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
}

/** Cada rol de la partida va a una sola cuenta de detalle, con todas sus llaves. */
async function enlazarTodo(roles: string[], codigo: string, llaves: string[] = []): Promise<void> {
  const cuentaId = await crearCuentaDeDetalle(e.cuenta.propietario, { codigo, nombre: `Cuenta ${codigo}` });
  for (const rol of roles) {
    const ofrecidas = (await e.cuenta.propietario.get(`/api/contabilidad/enlaces/llaves/${rol}`)).cuerpo;
    const todas = Array.isArray(ofrecidas) ? ofrecidas.map(({ llave }: { llave: string }) => llave) : [];
    for (const llave of [null, ...todas, ...llaves]) {
      await e.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
    }
  }
}

async function enlazar(): Promise<void> {
  const [ciclo] = await comoPropietario<{ cultivo_id: string }>(
    'select cultivo_id from cultivos.ciclos where id = $1',
    [e.cicloId],
  );
  await enlazarTodo(['cultivos_en_proceso'], '1.1', [ciclo!.cultivo_id]);
  await enlazarTodo(['jornales_por_pagar'], '1.2');
  await enlazarTodo(['sueldos_por_pagar'], '1.3');
  await enlazarTodo(['planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion'], '1.4');
  await enlazarTodo(
    [
      ...['prestaciones_por_pagar', 'cuotas_patronales_por_pagar', 'cuotas_de_seguridad_social_por_pagar'],
      ...['isr_de_asalariados_por_pagar', 'provision_aguinaldo', 'provision_bono_14', 'provision_vacaciones'],
      'provision_indemnizacion',
    ],
    '1.5',
  );
}

async function aprobarLaSemana(): Promise<string> {
  const aprobador = await crearAprobador(entorno, e.cuenta);
  const { id } = await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10);
  const calculada = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    motivoSinDocumento: 'Documentos en trámite',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return id;
}

/** Lo que la partida del documento puso en la cuenta `codigo`, en centavos (Debe menos Haber). */
async function enLaCuenta(codigo: string, documentoId: string): Promise<number> {
  const [fila] = await comoPropietario<{ centavos: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as centavos
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id
       join contabilidad.cuentas c on c.id = l.cuenta_id
      where c.codigo = $1 and p.origen_documento_id = $2 and p.estado = 'contabilizada'`,
    [codigo, documentoId],
  );
  return Number(fila!.centavos);
}

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'dosveces', ['bancos', 'contabilidad']);
  await contabilidadLista();
  await enlazar();
  const creada = await e.cuenta.propietario.post('/api/cultivos/labores', {
    ...{ cicloId: e.cicloId, fecha: FECHA, tipoDeLaborId: e.tipoId, jornales: '1', tarifa: '130.00' },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  ({ id: laborId, numero } = creada.cuerpo);
  const personas = e.gente.slice(0, 1);
  ({ avisos } = await guardado(
    e.cuenta.propietario,
    dias.cuerpoDelDia(e.escenario, {
      ...{ cuadrillaId: e.cuadrillaId, fecha: FECHA, personas: [dias.presente(personas[0]!)] },
      tarjetas: [dias.tarjeta(e.deshije, personas, { dondeTexto: 'Lote 1' })],
    }),
  ));
  planillaId = await aprobarLaSemana();
}, 180_000);

describe('el mismo trabajo en Cultivos y en El día con una labor sin destino', () => {
  it('queda dos veces en la contabilidad: en proceso por Cultivos y al gasto por la planilla', async () => {
    const conError = `select nombre, error_codigo from contabilidad.hechos where estado = 'con_error' and empresa_id = $1`;
    expect(await comoPropietario(conError, [e.cuenta.empresaId])).toEqual([]);
    expect(await enLaCuenta('1.1', laborId)).toBeGreaterThanOrEqual(13_000);
    expect(await enLaCuenta('1.2', laborId)).toBe(-13_000);
    expect(await enLaCuenta('1.4', planillaId)).toBeGreaterThanOrEqual(13_000);
    expect(await enLaCuenta('1.3', planillaId)).toBeLessThanOrEqual(-13_000);
  });

  it('avisa a quien anota el día, con el número de la labor, sin dinero y sin hablar de la bolsa', () => {
    const aviso = avisos.find(({ codigo }) => codigo === AVISO);

    expect(aviso?.mensaje).toContain(numero);
    expect(aviso?.mensaje).toContain('la contabilidad');
    expect(aviso?.mensaje).not.toContain('bolsa');
    expect(aviso?.mensaje).not.toMatch(/Q\s?\d/);
  });
});
