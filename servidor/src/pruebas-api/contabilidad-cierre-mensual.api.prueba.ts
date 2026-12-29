import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARTIDAS,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_PERIODOS,
  cerrarMes,
  contabilizarEn,
  deMes,
  reabrirMes,
  revisar,
} from './soporte/escenario-de-cierre-mensual.js';

const entorno = usarEntornoApi();
let empresa: EmpresaConCuentas;

const propietario = () => empresa.cuenta.propietario;
const ficha = async (id: string) => (await propietario().get(`${RUTA_DE_PARTIDAS}/${id}`)).cuerpo;
const saldosGuardados = (mes: number) =>
  consultar<{ cuenta_id: string; debe: string; haber: string }>(
    'select cuenta_id, debe, haber from contabilidad.saldos_de_periodo where empresa_id = $1 and ejercicio = 2026 and mes = $2',
    [empresa.cuenta.empresaId, mes],
  );

beforeAll(async () => {
  empresa = await empresaConCuentas(entorno, 'cierremensual');
});

describe('cerrar un mes: saldos del período y número de Diario (P-3 b)', () => {
  it('numera el Diario en orden de fecha, guarda los saldos y deja el mes cerrado', async () => {
    const tardia = await contabilizarEn(empresa, '2026-01-20');
    const temprana = await contabilizarEn(empresa, '2026-01-05', { glosa: 'Una anterior que llegó después' });
    expect([tardia.numero, temprana.numero]).toEqual([1, 2]);

    const revision = await revisar(propietario(), 1);
    expect(revision.exigeMotivo).toBe(false);
    expect(revision.cifras).toContainEqual(expect.objectContaining({ clave: 'partidas_contabilizadas', valor: '2' }));

    const cierre = await cerrarMes(propietario(), 1);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo).toMatchObject({ partidasNumeradas: 2, cuentasConSaldos: 2 });
    expect(cierre.cuerpo.periodo).toMatchObject({ ejercicio: 2026, mes: 1, estado: 'cerrado', vecesReabierto: 0 });
    expect((await ficha(temprana.id)).numeroDeDiario).toBe(1);
    expect((await ficha(tardia.id)).numeroDeDiario).toBe(2);
    expect((await ficha(tardia.id)).numero).toBe(1);
    const saldos = await saldosGuardados(1);
    expect(saldos.map((s) => [s.debe, s.haber]).sort()).toEqual([
      ['0.00', '200.00'],
      ['200.00', '0.00'],
    ]);
  });

  it('el mes cerrado ya no recibe partidas, y la lista dice cuál sigue y cuál se puede reabrir', async () => {
    const intento = await propietario().post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa, { fecha: '2026-01-15' }));

    const lista = await propietario().get(RUTA_DE_PERIODOS);

    expect(intento.cuerpo.error.codigo).toBe('periodo_contable_cerrado');
    expect(lista.cuerpo.siguienteMes).toEqual({ ejercicio: 2026, mes: 2 });
    expect(lista.cuerpo.ultimoCerrado).toEqual({ ejercicio: 2026, mes: 1 });
    expect(lista.cuerpo.periodos[0]).toMatchObject({
      mes: 1,
      estado: 'cerrado',
      desde: '2026-01-01',
      hasta: '2026-01-31',
    });
  });

  it('cerrar de nuevo un mes cerrado se rechaza', async () => {
    const revision = await revisar(propietario(), 1);
    const otra = await propietario().post(`${deMes(1)}/cerrar`, { huella: revision.huella });
    expect(otra.cuerpo.error.codigo).toBe('periodo_ya_cerrado');
  });
});

describe('cerrar: lo que se exige', () => {
  it('una huella que no corresponde a la revisión se rechaza', async () => {
    const mala = await propietario().post(`${deMes(2)}/cerrar`, { huella: 'a'.repeat(64) });
    expect(mala.cuerpo.error.codigo).toBe('revision_cambio');
    expect((await propietario().post(`${deMes(2)}/cerrar`, { huella: 'corta' })).estado).toBe(400);
  });

  it('los meses se cierran en orden', async () => {
    const intento = await cerrarMes(propietario(), 3);
    expect(intento.cuerpo.error).toMatchObject({ codigo: 'mes_anterior_abierto', detalles: { periodo: '2026-02' } });
  });

  it('un mes anterior al inicio de la contabilidad no existe', async () => {
    const intento = await propietario().post(`${deMes(12, 2025)}/revision`);
    expect(intento.cuerpo.error.codigo).toBe('periodo_anterior_al_inicio');
  });

  it('avisa de los meses abiertos con más de dos meses de atraso, sin bloquear', async () => {
    const revision = await revisar(propietario(), 2);
    const atraso = revision.hallazgos.find((h: { codigo: string }) => h.codigo === 'meses_abiertos_atrasados');
    expect(atraso).toMatchObject({ nivel: 'aviso' });
    expect(atraso.mensaje).toContain('2026-03');
    expect(atraso.mensaje).not.toContain('2026-02');
  });

  it('las partidas en borrador se avisan', async () => {
    const borrador = await propietario().post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa, { fecha: '2026-02-10' }));
    const revision = await revisar(propietario(), 2);
    expect(revision.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'partidas_sin_contabilizar', nivel: 'aviso' }),
    );
    await propietario().delete(`${RUTA_DE_PARTIDAS}/${borrador.cuerpo.id}`);
  });
});

describe('reabrir un mes', () => {
  it('pide motivo y solo reabre el último cerrado', async () => {
    expect((await cerrarMes(propietario(), 2)).estado).toBe(200);

    const sinMotivo = await propietario().post(`${deMes(2)}/reabrir`, {});
    const noEsElUltimo = await reabrirMes(propietario(), 1);
    const abierto = await reabrirMes(propietario(), 5);

    expect(sinMotivo.estado).toBe(400);
    expect(noEsElUltimo.cuerpo.error).toMatchObject({
      codigo: 'solo_se_reabre_el_ultimo',
      detalles: { periodo: '2026-02' },
    });
    expect(abierto.estado).toBe(404);
    expect((await reabrirMes(propietario(), 2, 'Primera reapertura')).estado).toBe(200);
  });

  it('borra los saldos y los números de Diario, audita lo que había y deja escribir otra vez', async () => {
    const de2 = await contabilizarEn(empresa, '2026-02-03');
    const cierre = await cerrarMes(propietario(), 2);
    expect(cierre.cuerpo.partidasNumeradas).toBe(1);
    expect((await ficha(de2.id)).numeroDeDiario).toBe(3);

    const reabierto = await reabrirMes(propietario(), 2, 'Se necesita una partida más');

    expect(reabierto.cuerpo).toMatchObject({ estado: 'abierto', vecesReabierto: 2, cerradoEn: null });
    expect((await ficha(de2.id)).numeroDeDiario).toBeNull();
    expect(await saldosGuardados(2)).toEqual([]);
    const auditoria = await consultar<{ accion: string; motivo: string; anterior: { saldos: unknown[] } }>(
      `select accion, motivo, anterior from core.auditoria where recurso = 'contabilidad.periodos' and registro_id like '%:2026-02' order by creado_en`,
    );
    expect(auditoria.map((fila) => fila.accion)).toEqual(['cerrar', 'reabrir', 'cerrar', 'reabrir']);
    expect(auditoria[3]).toMatchObject({ motivo: 'Se necesita una partida más' });
    expect(auditoria[3]!.anterior.saldos).toHaveLength(2);
    expect((await contabilizarEn(empresa, '2026-02-20')).estado).toBe('contabilizada');
  });
});

describe('cierre mensual: permisos y aislamiento', () => {
  it('cada acción pide su permiso', async () => {
    const { crearUsuarioConPermisos } = await import('./soporte/escenarios.js');
    const lector = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Lector',
      apellidos: 'Periodos',
      permisos: ['contabilidad.periodos.ver'],
    });

    expect((await lector.get(RUTA_DE_PERIODOS)).estado).toBe(200);
    expect((await lector.post(`${deMes(3)}/revision`)).estado).toBe(403);
    expect((await lector.post(`${deMes(3)}/cerrar`, { huella: 'a'.repeat(64) })).estado).toBe(403);
    expect((await lector.post(`${deMes(3)}/reabrir`, { motivo: 'x' })).estado).toBe(403);
    expect((await lector.post(`${deMes(3)}/regenerar`, {})).estado).toBe(403);
  });
});
