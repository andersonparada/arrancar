import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EscenarioDeConteos, HOY_DEL_CONTEO } from '../../../pruebas/dobles-de-conteos.js';
import { AnularAjusteDeConteo } from './anular-ajuste-de-conteo.js';
import { ContarElDinero } from './contar-el-dinero.js';
import { ListarConteos } from './leer-conteos.js';
import { RegistrarAjusteDeConteo, type PeticionDeAjusteDeConteo } from './registrar-ajuste-de-conteo.js';

const operador = operadorDePrueba();

/** Un escenario con quien ajusta distinto de quien contó, salvo que se diga lo contrario. */
function escenario(saldo = 60_000) {
  const e = new EscenarioDeConteos();
  e.saldo = saldo;
  e.conteos.registra = 'otra-persona';
  e.ajustes.registra = operador.usuarioId;
  const dependencias = e.dependencias();
  const contar = (efectivo: string, clave?: string) =>
    new ContarElDinero(dependencias).ejecutar(operador, { efectivo, claveDeIdempotencia: clave });
  const ajustar = async (conteoId: string, cambios: Partial<PeticionDeAjusteDeConteo> = {}) =>
    new RegistrarAjusteDeConteo(dependencias).ejecutar(operador, {
      ...{ conteoId, tipo: 'faltante', destinoDelFaltante: 'perdida', motivo: 'Vuelto mal dado' },
      ...cambios,
    });
  const anular = (id: string) => new AnularAjusteDeConteo(dependencias).ejecutar(operador, { id, motivo: 'Error' });
  const listar = () => new ListarConteos(dependencias).ejecutar(operador, { pagina: 1, limite: 10 });
  return { e, contar, ajustar, anular, listar };
}

const aFavor = (tipo: PeticionDeAjusteDeConteo['tipo'], delDueno?: string) => ({
  ...{ tipo, delDueno, destinoDelFaltante: undefined },
});

describe('contar a ciegas', () => {
  it('responde igual cuadre o no, y deja en la auditoría lo que se esperaba', async () => {
    const { e, contar } = escenario();
    const cuadra = await contar('600.00');
    const noCuadra = await contar('450.00');
    expect(Object.keys(cuadra).sort()).toEqual(['contadoEn', 'fecha', 'id']);
    expect(Object.keys(noCuadra).sort()).toEqual(Object.keys(cuadra).sort());
    expect(noCuadra.fecha).toBe(HOY_DEL_CONTEO);
    expect(e.auditoria.entradas[1]!.anterior).toMatchObject({ efectivoEsperado: '600.00' });
  });

  it('la misma clave con lo mismo no cuenta dos veces; con otra cifra se rechaza', async () => {
    const { e, contar } = escenario();
    const clave = crypto.randomUUID();
    const primero = await contar('450.00', clave);
    expect(await contar('450.00', clave)).toEqual(primero);
    await expect(contar('451.00', clave)).rejects.toMatchObject({ codigo: 'clave_de_idempotencia_reutilizada' });
    expect(e.conteos.conteos).toHaveLength(1);
  });

  it('las cifras solo las ve quien ve saldos o ajusta', async () => {
    const { e, contar, listar } = escenario();
    await contar('450.00');
    expect((await listar()).filas[0]).not.toHaveProperty('efectivoEsperado');
    expect((await listar()).filas[0]).not.toHaveProperty('ajustes');
    e.permisos = ['cuentas-por-cobrar.ajustes-de-conteo.crear'];
    expect((await listar()).filas[0]).toMatchObject({ efectivoEsperado: '600.00', diferencia: '-150.00' });
  });

  it('quien solo cuenta ve lo contado en sus conteos y nada en los ajenos', async () => {
    const { e, contar, listar } = escenario();
    e.conteos.registra = operador.usuarioId;
    await contar('450.00');
    e.conteos.registra = 'otra-persona';
    await contar('475.00');
    expect((await listar()).filas.map((fila) => fila.efectivoContado)).toEqual([null, '450.00']);
    e.permisos = ['cuentas-por-cobrar.reportes-de-cartera.ver'];
    expect((await listar()).filas.map((fila) => fila.efectivoContado)).toEqual(['475.00', '450.00']);
  });
});

describe('ajustar un conteo', () => {
  it('el faltante es la diferencia exacta, deja rastro y publica su evento', async () => {
    const { e, contar, ajustar } = escenario();
    const { id } = await contar('450.00');
    const { ajustes } = await ajustar(id);
    expect(ajustes).toMatchObject([{ tipo: 'faltante', monto: '150.00', hechoPorUnaSolaPersona: false }]);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.ajuste_de_conteo_registrado']);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({ montoCentavos: 15_000, fecha: HOY_DEL_CONTEO });
    expect(e.auditoria.acciones()).toContain('cuentas-por-cobrar.ajustes-de-conteo:crear');
    await expect(ajustar(id)).rejects.toMatchObject({ codigo: 'conteo_ya_ajustado' });
  });

  it('solo el último conteo, sin movimientos después y con diferencia', async () => {
    const { e, contar, ajustar } = escenario();
    const viejo = await contar('450.00');
    const nuevo = await contar('600.00');
    await expect(ajustar(viejo.id)).rejects.toMatchObject({ codigo: 'conteo_no_es_el_ultimo' });
    await expect(ajustar(nuevo.id)).rejects.toMatchObject({ codigo: 'conteo_sin_diferencia' });
    const otro = await contar('450.00');
    e.saldo = 55_000;
    await expect(ajustar(otro.id)).rejects.toMatchObject({ codigo: 'movimientos_despues_del_conteo' });
  });

  it('con el mes del conteo cerrado no se ajusta', async () => {
    const { e, contar, ajustar } = escenario(100_000);
    const { id } = await contar('900.00');
    e.mesesCerrados = ['2027-01'];
    e.reloj.fecha = '2027-02-05';
    await expect(ajustar(id)).rejects.toMatchObject({ codigo: 'mes_del_conteo_cerrado' });
    const deHoy = await contar('900.00');
    expect((await ajustar(deHoy.id)).ajustes).toMatchObject([{ fecha: '2027-02-05', monto: '100.00' }]);
  });

  it('quien contó no ajusta si hay otra persona; si está solo, puede y queda marcado', async () => {
    const { e, contar, ajustar } = escenario();
    e.conteos.registra = operador.usuarioId;
    const { id } = await contar('450.00');
    e.hayOtraPersona = true;
    await expect(ajustar(id)).rejects.toMatchObject({ codigo: 'quien_conto_no_ajusta' });
    e.hayOtraPersona = false;
    expect((await ajustar(id)).ajustes).toMatchObject([{ hechoPorUnaSolaPersona: true }]);
  });

  it('lo que puso el dueño se separa del sobrante y la suma es la diferencia', async () => {
    const { contar, ajustar } = escenario();
    const { id } = await contar('1000.00');
    const { ajustes } = await ajustar(id, aFavor('sobrante', '300.00'));
    expect(ajustes).toMatchObject([
      { tipo: 'dinero_del_dueno', monto: '300.00' },
      { tipo: 'sobrante', monto: '100.00' },
    ]);
  });

  it('con lo esperado en negativo, lo que falta para cero solo es dinero del dueño', async () => {
    const { contar, ajustar } = escenario(-20_000);
    const { id } = await contar('50.00');
    await expect(ajustar(id, aFavor('sobrante'))).rejects.toMatchObject({ codigo: 'sobrante_con_esperado_negativo' });
    const { ajustes } = await ajustar(id, aFavor('sobrante', '200.00'));
    expect(ajustes).toMatchObject([{ monto: '200.00' }, { tipo: 'sobrante', monto: '50.00' }]);
  });

  it('un faltante no se explica como sobrante, ni sin destino', async () => {
    const { contar, ajustar } = escenario();
    const { id } = await contar('450.00');
    for (const cambios of [aFavor('sobrante'), { destinoDelFaltante: undefined }]) {
      await expect(ajustar(id, cambios)).rejects.toMatchObject({ codigo: 'ajuste_de_conteo_invalido' });
    }
  });
});

describe('saldo inicial', () => {
  const inicial = aFavor('saldo_inicial');

  it('vale con el primer conteo, una sola vez, y para reemplazar uno anulado', async () => {
    const { e, contar, ajustar, anular } = escenario(0);
    const primero = await contar('2000.00');
    const [ajuste] = (await ajustar(primero.id, inicial)).ajustes!;
    e.saldo = 200_000;
    const segundo = await contar('2100.00');
    await expect(ajustar(segundo.id, inicial)).rejects.toMatchObject({ codigo: 'saldo_inicial_no_disponible' });
    await anular(ajuste!.id);
    e.saldo = 0;
    e.reloj.fecha = '2027-02-02';
    const tercero = await contar('2100.00');
    expect((await ajustar(tercero.id, inicial)).ajustes).toMatchObject([{ tipo: 'saldo_inicial' }]);
  });

  it('otro día solo si el mes del primer conteo ya se cerró, en el primer conteo del mes', async () => {
    const { e, contar, ajustar } = escenario(0);
    await contar('0.00');
    e.reloj.fecha = '2027-02-03';
    const enFebrero = await contar('800.00');
    await expect(ajustar(enFebrero.id, inicial)).rejects.toMatchObject({ codigo: 'saldo_inicial_no_disponible' });
    e.mesesCerrados = ['2027-01'];
    expect((await ajustar(enFebrero.id, inicial)).ajustes).toMatchObject([{ monto: '800.00' }]);
  });
});

describe('saldo inicial con lo esperado en negativo', () => {
  it('se acepta por toda la diferencia: no es un ingreso', async () => {
    const { contar, ajustar } = escenario(-20_000);
    const { id } = await contar('50.00');
    const { ajustes } = await ajustar(id, aFavor('saldo_inicial'));
    expect(ajustes).toMatchObject([{ tipo: 'saldo_inicial', monto: '250.00' }]);
  });
});

describe('anular un ajuste', () => {
  it('lleva la fecha de hoy, rastro y evento, y no se repite', async () => {
    const { e, contar, ajustar, anular } = escenario();
    const { id } = await contar('450.00');
    const [ajuste] = (await ajustar(id)).ajustes!;
    e.reloj.fecha = '2027-02-03';
    expect(await anular(ajuste!.id)).toMatchObject({ estado: 'anulado', fechaDeAnulacion: '2027-02-03' });
    expect(e.auditoria.acciones()).toContain('cuentas-por-cobrar.ajustes-de-conteo:anular');
    expect(e.publicador.nombres().at(-1)).toBe('cuentas-por-cobrar.ajuste_de_conteo_anulado');
    await expect(anular(ajuste!.id)).rejects.toMatchObject({ codigo: 'ajuste_de_conteo_ya_anulado' });
  });

  it('un sobrante cuyo dinero ya salió no se anula', async () => {
    const { e, contar, ajustar, anular } = escenario();
    const { id } = await contar('700.00');
    const [ajuste] = (await ajustar(id, aFavor('sobrante'))).ajustes!;
    e.menor = 5_000;
    await expect(anular(ajuste!.id)).rejects.toMatchObject({ codigo: 'dinero_del_ajuste_ya_salio' });
  });
});
