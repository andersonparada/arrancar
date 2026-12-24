import { beforeEach, describe, expect, it } from 'vitest';
import { InicioInvalido } from '../../../dominio/errores.js';
import { MesesCerradosDesdeLaApertura } from '../../../dominio/errores-de-inicio.js';
import { PeriodoContableCerrado } from '../../../dominio/errores-de-partida.js';
import {
  armarEscenarioDeApertura,
  operador,
  saldosDeBancos,
  saldosDeCuentasPorPagar,
} from '../../../pruebas/escenario-de-apertura.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let e: Escenario;

const CARGA = { fechaDeInicio: '2026-01-01' };

beforeEach(async () => {
  e = await armarEscenarioDeApertura();
  e.saldos.respuestas = [
    { modulo: 'bancos', saldos: saldosDeBancos() },
    { modulo: 'cuentas-por-pagar', saldos: saldosDeCuentasPorPagar() },
  ];
});

/** El contador escribe su apertura: lleva a la puente lo que los módulos sacaron (Q680.00) y el resto a capital. */
async function escribirLaAperturaDelContador(montoDeLaPuente = '680.00') {
  return e.crear.ejecutar(operador, {
    solicitud: {
      tipo: 'apertura',
      fecha: '2026-01-01',
      glosa: 'Balance de apertura',
      lineas: [
        { cuentaId: e.cuentasDeApertura.puente.id, debe: montoDeLaPuente, haber: '0' },
        { cuentaId: e.cuentasDeApertura.capital.id, debe: '0', haber: montoDeLaPuente },
      ],
    },
    permisos: { enCuentasDeControl: true, aprobarPropias: false },
  });
}

const codigos = (hallazgos: Array<{ codigo: string }> | undefined) => hallazgos?.map(({ codigo }) => codigo);

describe('revisión del cierre de la carga', () => {
  it('sin la contabilidad iniciada no dice nada', async () => {
    e.inicios.vaciar();

    expect(await e.revisar.ejecutar(operador, CARGA)).toBeNull();
  });

  it('con la puente cuadrada con la partida del contador no hay hallazgos de puente', async () => {
    await escribirLaAperturaDelContador();

    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(revision?.nombreDelModulo).toBe('Contabilidad');
    expect(codigos(revision?.hallazgos)).toEqual([]);
    expect(revision?.cifras.find(({ clave }) => clave === 'diferencia_en_la_puente')?.valor).toBe('0.00');
    expect(revision?.resumen).toBe('Apertura contable al 2026-01-01: 2 módulos con saldos');
  });

  it('con la puente distinta de cero pide motivo y da la diferencia y el desglose por módulo', async () => {
    await escribirLaAperturaDelContador('500.00');

    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(revision?.hallazgos).toEqual([
      expect.objectContaining({ codigo: 'puente_de_apertura_no_cuadra', nivel: 'pide_motivo' }),
    ]);
    expect(revision?.hallazgos[0]?.mensaje).toContain('Bancos Q 1,500.00');
    expect(revision?.hallazgos[0]?.mensaje).toContain('Cuentas por pagar -Q 820.00');
    const cifras = Object.fromEntries((revision?.cifras ?? []).map(({ clave, valor }) => [clave, valor]));
    expect(cifras).toMatchObject({
      saldo_de_bancos: '1500.00',
      'saldo_de_cuentas-por-pagar': '-820.00',
      saldos_de_los_modulos: '680.00',
      puente_del_contador: '500.00',
      diferencia_en_la_puente: '-180.00',
    });
  });

  it('sin la partida del contador avisa y, como la puente queda con los saldos, también pide motivo', async () => {
    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(codigos(revision?.hallazgos)).toEqual(['puente_de_apertura_no_cuadra', 'sin_partida_de_apertura']);
    expect(revision?.hallazgos.find(({ codigo }) => codigo === 'sin_partida_de_apertura')?.nivel).toBe('aviso');
  });

  it('una partida del contador anulada no cuenta', async () => {
    const borrador = await escribirLaAperturaDelContador();
    await e.contabilizar.ejecutar(operador, borrador.id, { enCuentasDeControl: true });
    await e.anular.ejecutar(operador, borrador.id, {
      motivo: 'Estaba mal',
      permisos: { enCuentasDeControl: true },
    });

    expect(codigos((await e.revisar.ejecutar(operador, CARGA))?.hallazgos)).toContain('sin_partida_de_apertura');
  });

  it('sin saldos en los módulos y sin partida, solo avisa que falta la partida', async () => {
    e.saldos.respuestas = [];

    expect(codigos((await e.revisar.ejecutar(operador, CARGA))?.hallazgos)).toEqual(['sin_partida_de_apertura']);
  });

  it('avisa que con su usuario no se arma si un módulo no se ve completo', async () => {
    const alcanceIncompleto = 'Pida a un usuario que vea todos los fondos.';
    const saldos = { nombreDelModulo: 'Caja chica', lineas: [], pendientes: [], alcanceIncompleto };
    e.saldos.respuestas.push({ modulo: 'caja-chica', saldos });

    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(revision?.hallazgos[0]).toMatchObject({
      codigo: 'apertura_sin_alcance_total',
      nivel: 'aviso',
      mensaje: alcanceIncompleto,
    });
  });

  it('avisa qué roles no tienen cuenta enlazada', async () => {
    e.enlaces.quitar('puente_de_apertura');

    const revision = await e.revisar.ejecutar(operador, CARGA);

    const aviso = revision?.hallazgos.find(({ codigo }) => codigo === 'apertura_sin_enlace');
    expect(aviso?.nivel).toBe('aviso');
    expect(aviso?.mensaje).toContain('puente_de_apertura');
  });

  it('trae los pendientes que los módulos no pudieron calcular', async () => {
    e.saldos.respuestas = [{ modulo: 'bancos', saldos: saldosDeBancos({ pendientes: ['Falta una cuenta'] }) }];

    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(revision?.hallazgos.find(({ codigo }) => codigo === 'apertura_con_pendientes')?.mensaje).toBe(
      'Bancos: Falta una cuenta',
    );
  });

  it('avisa si la contabilidad empieza desde la carga en otra fecha', async () => {
    const revision = await e.revisar.ejecutar(operador, { fechaDeInicio: '2026-02-01' });

    expect(codigos(revision?.hallazgos)).toContain('inicio_distinto_de_la_carga');
  });

  it('avisa los pendientes de un módulo sin saldos', async () => {
    e.saldos.respuestas = [
      {
        modulo: 'cuentas-por-pagar',
        saldos: { nombreDelModulo: 'Cuentas por pagar', lineas: [], pendientes: ['Hay Q20.00 de retenciones'] },
      },
    ];

    const revision = await e.revisar.ejecutar(operador, CARGA);

    expect(revision?.hallazgos).toContainEqual(
      expect.objectContaining({
        codigo: 'apertura_con_pendientes',
        mensaje: 'Cuentas por pagar: Hay Q20.00 de retenciones',
      }),
    );
    expect(revision?.resumen).toContain('0 módulos con saldos');
  });

  it('no escribe nada', async () => {
    await e.revisar.ejecutar(operador, CARGA);

    expect(e.aperturasDeModulos()).toEqual([]);
    expect((await e.inicio()).tieneLaAperturaArmada).toBe(false);
  });
});

describe('al cerrar la carga', () => {
  it('arma las aperturas de una contabilidad iniciada desde la carga', async () => {
    await e.alCerrar.ejecutar(operador, CARGA);

    expect(e.aperturasDeModulos()).toHaveLength(2);
    expect((await e.inicio()).tieneLaAperturaArmada).toBe(true);
  });

  it('no repite lo ya armado', async () => {
    await e.alCerrar.ejecutar(operador, CARGA);
    await e.alCerrar.ejecutar(operador, CARGA);

    expect(e.aperturasDeModulos()).toHaveLength(2);
  });

  it('sin contabilidad iniciada no hace nada', async () => {
    e.inicios.vaciar();

    await e.alCerrar.ejecutar(operador, CARGA);

    expect(e.aperturasDeModulos()).toEqual([]);
  });

  it('con otra fecha que la de la carga, rechaza el cierre', async () => {
    await expect(e.alCerrar.ejecutar(operador, { fechaDeInicio: '2026-02-01' })).rejects.toThrow(InicioInvalido);
  });

  it('un error al armar (mes cerrado) se propaga para deshacer el cierre', async () => {
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(e.alCerrar.ejecutar(operador, CARGA)).rejects.toThrow(PeriodoContableCerrado);
  });
});

describe('al reabrir la carga', () => {
  it('cancela las aperturas armadas y deja el inicio por armar', async () => {
    await e.alCerrar.ejecutar(operador, CARGA);

    await e.alReabrir.ejecutar(operador);

    expect(e.aperturasDeModulos().map((p) => p.instantanea().estado)).toEqual(['anulada', 'anulada']);
    expect((await e.inicio()).tieneLaAperturaArmada).toBe(false);
  });

  it('sin aperturas armadas no hace nada', async () => {
    await e.alReabrir.ejecutar(operador);

    expect(e.auditoria.acciones()).toEqual([]);
  });

  it('con el período cerrado, veta la reapertura', async () => {
    await e.alCerrar.ejecutar(operador, CARGA);
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(e.alReabrir.ejecutar(operador)).rejects.toThrow(MesesCerradosDesdeLaApertura);
  });
});

describe('vista previa de las aperturas', () => {
  it('muestra lo que armaría cada módulo y cómo quedaría la puente, sin escribir', async () => {
    await escribirLaAperturaDelContador();

    const vista = await e.vistaPrevia.ejecutar(operador, '2026-07-01');

    expect(vista).toMatchObject({
      fechaDeInicio: '2026-07-01',
      fechaDeCorte: '2026-06-30',
      puente: { deLosModulos: '680.00', delContador: '680.00', diferencia: '0.00', hayPartidaDelContador: true },
      sinEnlace: [],
    });
    expect(vista.modulos.map(({ modulo, saldoNeto }) => [modulo, saldoNeto])).toEqual([
      ['bancos', '1500.00'],
      ['cuentas-por-pagar', '-820.00'],
    ]);
    expect(vista.modulos[0]?.lineas[0]).toEqual({
      rol: 'cuenta_bancaria',
      llave: 'banco-1',
      etiqueta: 'Monetaria',
      debe: '1500.00',
      haber: '0.00',
    });
    expect(e.saldos.preguntas).toEqual([{ fecha: '2026-06-30', proposito: 'apertura' }]);
    expect(e.aperturasDeModulos()).toEqual([]);
  });

  it('un módulo sin saldos pero con pendientes aparece sin líneas y no arma partida', async () => {
    e.saldos.respuestas = [
      {
        modulo: 'cuentas-por-pagar',
        saldos: { nombreDelModulo: 'Cuentas por pagar', lineas: [], pendientes: ['Hay Q20.00 de retenciones'] },
      },
    ];

    const vista = await e.vistaPrevia.ejecutar(operador, '2026-07-01');

    expect(vista.modulos).toEqual([
      expect.objectContaining({ modulo: 'cuentas-por-pagar', lineas: [], pendientes: ['Hay Q20.00 de retenciones'] }),
    ]);
    expect(await e.armar.ejecutar(operador, await e.inicio())).toBe(0);
    expect(e.aperturasDeModulos()).toEqual([]);
  });

  it('dice qué roles faltan por enlazar', async () => {
    e.enlaces.quitar('puente_de_apertura');

    expect((await e.vistaPrevia.ejecutar(operador, '2026-07-01')).sinEnlace).toEqual(['puente_de_apertura']);
  });
});
