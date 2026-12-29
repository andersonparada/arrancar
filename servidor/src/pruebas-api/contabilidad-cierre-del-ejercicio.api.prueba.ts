/** CA-8: revisar y cerrar el año de punta a punta (cierre anual §4 y §10, casos 2, 8, 16 y 19). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_EJERCICIOS,
  cerrarLosMeses,
  enlazar,
  prepararAnioPorCerrar,
  revisarAnio,
} from './soporte/escenario-de-cierre-del-ejercicio.js';
import { RUTA_DE_ESTADOS, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const propietario = () => escenario.cuenta.propietario;
const cerrar = (cuerpo: Record<string, unknown>) => propietario().post(`${RUTA_DE_EJERCICIOS}/2026/cerrar`, cuerpo);
const codigos = (lista: { codigo: string }[]) => lista.map(({ codigo }) => codigo);
const partidasDelSistema = () =>
  consultar<{ tipo: string; estado: string; fecha: string; mes: number; cuenta: string; debe: string; haber: string }>(
    `select p.tipo, p.estado, p.fecha::text as fecha, p.mes, c.codigo as cuenta, l.debe, l.haber
       from contabilidad.partidas p
       join contabilidad.lineas_de_partida l on l.partida_id = p.id
       join contabilidad.cuentas c on c.id = l.cuenta_id
      where p.tipo in ('cierre', 'traslado') and p.empresa_id = $1
      order by p.tipo, c.codigo`,
    [escenario.cuenta.empresaId],
  );

/** Capital (menos retiros), acumulados, resultado del ejercicio y total del patrimonio al corte. */
async function patrimonioAl(corte: string): Promise<string[]> {
  const balance = (await propietario().get(`${RUTA_DE_ESTADOS}/balance-general?corte=${corte}`)).cuerpo;
  expect(balance.cuadra).toBe(true);
  const secciones = balance.secciones as { clave: string; filas: { clave: string; actual: string }[] }[];
  const { filas } = secciones.find(({ clave }) => clave === 'patrimonio')!;
  const rubros = ['capital', 'resultados_acumulados', 'resultado_del_ejercicio'];
  return [...rubros.map((r) => filas.find((f) => f.clave === r)?.actual ?? '0.00'), balance.totalPatrimonio.actual];
}

beforeAll(async () => {
  escenario = await prepararAnioPorCerrar(entorno, 'cierredelanio');
});

describe('lo que falta antes de cerrar', () => {
  it('dice los meses sin cerrar y los enlaces, sin partidas, y cerrar no escribe nada', async () => {
    const antes = await revisarAnio(propietario(), 2027);
    expect(codigos(antes.faltantes)).toEqual(
      expect.arrayContaining(['ejercicio_sin_terminar', 'ejercicio_anterior_sin_cerrar', 'meses_sin_cerrar']),
    );

    const revision = await revisarAnio(propietario(), 2026);
    expect(codigos(revision.faltantes)).toEqual(['meses_sin_cerrar']);
    expect(revision.puedeCerrar).toBe(false);
    const intento = await cerrar({ huella: revision.huella, motivo: 'Con meses abiertos' });

    expect(intento.cuerpo.error.codigo).toBe('meses_sin_cerrar');
    expect(await partidasDelSistema()).toEqual([]);
    expect(await consultar('select 1 from contabilidad.periodos where mes = 13')).toEqual([]);
  });

  it('con los meses cerrados queda la vista previa de las dos partidas y su destino', async () => {
    await cerrarLosMeses(propietario());

    const sinCapital = await revisarAnio(propietario(), 2026);
    expect(sinCapital.destino).toBe('resultados_acumulados');
    await enlazar(escenario, 'capital_del_propietario', '3.1');
    const revision = await revisarAnio(propietario(), 2026);

    expect(revision).toMatchObject({ faltantes: [], destino: 'capital', puedeCerrar: true, exigeMotivo: false });
    expect(revision).toMatchObject({
      tipoDePersona: 'individual',
      enCapital: { retiros: '8000.00', cambio: '13000.00' },
    });
    expect(codigos(revision.hallazgos)).toContain('impuesto_de_diciembre');
    expect(codigos(revision.hallazgos)).not.toContain('corte_de_proveedores');
    expect(revision.cifras).toContainEqual({ clave: 'resultado', etiqueta: 'Ganancia del año', valor: '21000.00' });
    expect(
      revision.partidas.map((p: { tipo: string; fecha: string; total: string }) => [p.tipo, p.fecha, p.total]),
    ).toEqual([
      ['cierre', '2026-12-31', '50000.00'],
      ['traslado', '2027-01-01', '21000.00'],
    ]);
    expect(revision.huella).not.toBe(sinCapital.huella);
    expect((await cerrar({ huella: sinCapital.huella })).cuerpo.error.codigo).toBe('revision_cambio');
  });
});

describe('quién revisa y quién cierra', () => {
  it('sin ver reportes no salen montos ni se cierra', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Rosa',
      apellidos: 'Ramos',
      permisos: ['contabilidad.ejercicios.cerrar'],
    });

    const revision = await revisarAnio(usuario, 2026);
    expect(revision).toMatchObject({ cifras: [], partidas: [], destino: null, huella: '', puedeCerrar: false });
    expect((await usuario.post(`${RUTA_DE_EJERCICIOS}/2026/cerrar`, { huella: 'a'.repeat(64) })).estado).toBe(403);
  });

  it('soporte no revisa ni cierra el año', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
    const revision = await entorno.soporte.post(`${RUTA_DE_EJERCICIOS}/2026/cierre/revision`);
    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(403);
  });
});

describe('cerrar el año', () => {
  it('dos a la vez: uno cierra y el otro se entera de que ya está cerrado', async () => {
    const antes = await patrimonioAl('2026-12-31');
    const { huella } = await revisarAnio(propietario(), 2026);

    const respuestas = await Promise.all([cerrar({ huella }), cerrar({ huella })]);

    const estados = respuestas.map(({ estado }) => estado).sort();
    expect(estados, JSON.stringify(respuestas.map(({ cuerpo }) => cuerpo))).toEqual([200, 422]);
    const rechazada = respuestas.find(({ estado }) => estado === 422)!;
    expect(rechazada.cuerpo.error.codigo).toBe('ejercicio_ya_cerrado');
    expect(respuestas.find(({ estado }) => estado === 200)!.cuerpo).toMatchObject({
      destino: 'capital',
      resultado: '21000.00',
    });
    expect(antes).toEqual(['92000.00', '0.00', '21000.00', '113000.00']);
    expect(await patrimonioAl('2026-12-31')).toEqual(antes);
    expect(await patrimonioAl('2027-01-01')).toEqual(['113000.00', '0.00', '0.00', '113000.00']);
  });

  it('escribe las dos partidas exactas, con número, la de cierre en el 13', async () => {
    const lineas = await partidasDelSistema();

    expect(lineas.map((l) => [l.tipo, l.estado, l.fecha, l.mes, l.cuenta, l.debe, l.haber])).toEqual([
      ['cierre', 'contabilizada', '2026-12-31', 13, '3.2', '0.00', '21000.00'],
      ['cierre', 'contabilizada', '2026-12-31', 13, '4.1', '50000.00', '0.00'],
      ['cierre', 'contabilizada', '2026-12-31', 13, '4.2', '0.00', '23000.00'],
      ['cierre', 'contabilizada', '2026-12-31', 13, '4.3', '0.00', '6000.00'],
      ['traslado', 'contabilizada', '2027-01-01', 1, '3.1', '0.00', '13000.00'],
      ['traslado', 'contabilizada', '2027-01-01', 1, '3.2', '21000.00', '0.00'],
      ['traslado', 'contabilizada', '2027-01-01', 1, '3.4', '0.00', '8000.00'],
    ]);
  });

  it('deja la constancia, el 13 cerrado con su Diario y la auditoría', async () => {
    const [constancia] = await consultar<Record<string, unknown>>(
      `select destino, resultado, retiros_trasladados, tipo_de_persona, regimen_iva,
              partida_de_cierre_id is not null as cierre, partida_de_traslado_id is not null as traslado
         from contabilidad.cierres_de_ejercicio where empresa_id = $1`,
      [escenario.cuenta.empresaId],
    );
    expect(constancia).toEqual({
      destino: 'capital',
      resultado: '21000.00',
      retiros_trasladados: '8000.00',
      tipo_de_persona: 'individual',
      regimen_iva: 'primario_pecuario',
      cierre: true,
      traslado: true,
    });
    const [periodo] = await consultar<{ estado: string; numerada: boolean }>(
      `select pe.estado, p.numero_de_diario is not null as numerada from contabilidad.periodos pe
         join contabilidad.partidas p on p.empresa_id = pe.empresa_id and p.ejercicio = pe.ejercicio and p.mes = pe.mes
        where pe.empresa_id = $1 and pe.mes = 13`,
      [escenario.cuenta.empresaId],
    );
    expect(periodo).toEqual({ estado: 'cerrado', numerada: true });
    const auditoria = await consultar<{ accion: string }>(
      `select accion from core.auditoria
        where empresa_id = $1 and recurso = 'contabilidad.periodos' and registro_id like '%:2026-13'`,
      [escenario.cuenta.empresaId],
    );
    expect(auditoria).toEqual([{ accion: 'cerrar' }]);
  });

  it('dice cómo quedó el cierre; sin ver reportes, sin el resultado', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Luis',
      apellidos: 'Lopez',
      permisos: ['contabilidad.periodos.ver'],
    });

    const todo = (await propietario().get(`${RUTA_DE_EJERCICIOS}/2026/cierre`)).cuerpo;
    const sinCifras = (await usuario.get(`${RUTA_DE_EJERCICIOS}/2026/cierre`)).cuerpo;
    const abierto = (await propietario().get(`${RUTA_DE_EJERCICIOS}/2027/cierre`)).cuerpo;

    expect(todo).toMatchObject({ cerrado: true, definitivo: false, destino: 'capital', resultado: '21000.00' });
    expect([todo.partidaDeCierreId, todo.partidaDeTrasladoId, todo.cerradoEn].every(Boolean)).toBe(true);
    expect(sinCifras).toMatchObject({ cerrado: true, resultado: null });
    expect(abierto).toMatchObject({ cerrado: false, partidaDeCierreId: null, resultado: null });
  });

  it('el 13 no se cierra ni se reabre como un mes, y sus partidas no se anulan a mano', async () => {
    const [cierre] = await consultar<{ id: string }>(
      `select id from contabilidad.partidas where tipo = 'cierre' and empresa_id = $1`,
      [escenario.cuenta.empresaId],
    );

    const reabrir = await propietario().post('/api/contabilidad/periodos/2026/13/reabrir', { motivo: 'Probar' });
    const mes = await propietario().post('/api/contabilidad/periodos/2026/12/reabrir', { motivo: 'Probar' });
    const anular = await propietario().post(`/api/contabilidad/partidas/${cierre!.id}/anular`, { motivo: 'Probar' });

    expect(reabrir.cuerpo.error.codigo).toBe('use_reabrir_ejercicio');
    expect(mes.cuerpo.error.codigo).toBe('solo_se_reabre_el_ultimo');
    expect(anular.cuerpo.error.codigo).toBe('partida_de_cierre_no_se_cambia_a_mano');
  });
});
