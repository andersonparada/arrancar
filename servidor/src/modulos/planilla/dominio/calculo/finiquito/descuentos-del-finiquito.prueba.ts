import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { recalcularCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import {
  CUOTAS,
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  delSistema,
  deIndemnizacion,
  deuda,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';

const VACACIONES = delSistema('vacaciones_compensadas', 100_000);
const AGUINALDO = delSistema('aguinaldo', 200_000);

describe('finiquito: embargos según la medida de la orden (PL-8f)', () => {
  it('hasta el límite retiene el tope de ley de la base: el 35 % en un embargo común', () => {
    const recibo = reciboCon([VACACIONES], datosDe([comun('c1')]));

    expect(deId(recibo, 'c1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 0 });
    expect(recibo.neto).toBe(65_000);
  });

  it('no alcanza: no retiene nada, pero avisa que el embargo sigue activo para informar al juzgado', () => {
    const recibo = reciboCon([VACACIONES], datosDe([comun('c1', { enLaLiquidacion: 'no_alcanza' })]));

    expect(deId(recibo, 'c1')).toBeUndefined();
    expect(recibo.avisos).toContainEqual({ codigo: 'embargo_activo_en_terminacion', detalle: 'c1' });
  });

  it('porcentaje de la orden retiene ese porcentaje de la base', () => {
    const orden = comun('c1', {
      enLaLiquidacion: 'porcentaje_de_la_orden',
      forma: 'porcentaje',
      porcentaje: '20.0000',
      cuota: null,
    });

    expect(deId(reciboCon([VACACIONES], datosDe([orden])), 'c1')?.monto).toBe(20_000);
  });

  it('monto ordenado: retiene lo ordenado sin pasar del límite y avisa lo que no cupo', () => {
    const orden = comun('c1', { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 50_000 });
    const recibo = reciboCon([VACACIONES], datosDe([orden]));

    expect(deId(recibo, 'c1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 15_000 });
    expect(codigos(recibo)).toContain('embargo_excede_limite');
  });

  it('el tope por mes solo toma lo que falta del mes, sumando lo que ya retuvo la ordinaria', () => {
    const orden = comun('c1', {
      forma: 'monto_mensual',
      cuota: 30_000,
      descontadoEnElMes: 25_000,
      enLaLiquidacion: 'lo_que_falta_del_mes',
    });

    expect(deId(reciboCon([VACACIONES], datosDe([orden])), 'c1')?.monto).toBe(5_000);
    const alLimite = reciboCon([VACACIONES], datosDe([{ ...orden, enLaLiquidacion: 'hasta_el_limite' }]));
    expect(deId(alLimite, 'c1')?.monto).toBe(35_000);
  });

  it('el aguinaldo y el Bono 14 solo entran en la base si la orden los alcanza', () => {
    const sin = reciboCon([VACACIONES, AGUINALDO], datosDe([deAlimentos('a1')]));
    const con = reciboCon([VACACIONES, AGUINALDO], datosDe([deAlimentos('a1', { alcanzaAguinaldoYBono14: true })]));

    expect(deId(sin, 'a1')?.monto).toBe(50_000);
    expect(deId(con, 'a1')?.monto).toBe(150_000);
  });

  it('la indemnización solo la alcanza una orden de alimentos que lo dice', () => {
    const lineas = [VACACIONES, deIndemnizacion(400_000)];
    const sin = reciboCon(lineas, datosDe([deAlimentos('a1')]));
    const con = reciboCon(lineas, datosDe([deAlimentos('a1', { alcanzaIndemnizacion: true })]));
    const comunes = reciboCon(lineas, datosDe([comun('c1')]));

    expect(deId(sin, 'a1')?.monto).toBe(50_000);
    expect(deId(con, 'a1')?.monto).toBe(250_000);
    expect(deId(comunes, 'c1')?.monto).toBe(35_000);
  });

  it('con la lectura literal, quien gana el mínimo o menos no sufre embargo común, pero sí de alimentos', () => {
    const datos = datosDe([comun('c1'), deAlimentos('a1')], { noSuperaElMinimo: true });
    const recibo = reciboCon([VACACIONES], datos);

    expect(deId(recibo, 'c1')).toMatchObject({ monto: 0, pendienteNoDescontado: 100_000 });
    expect(deId(recibo, 'a1')?.monto).toBe(50_000);
    expect(codigos(recibo)).toContain('embargo_sin_margen');
  });

  it('con total con piso, el embargo común no baja al trabajador del mínimo de los días de vacaciones', () => {
    const datos = datosDe([comun('c1')], {
      reglas: { base: 'total_con_piso', combinacion: 'adicional', fueraDeLoPermitido: false },
    });
    const conDias = lineaDe(conceptoDe('vacaciones_compensadas'), {
      monto: 100_000,
      origen: 'sistema',
      cantidad: '8.00',
    });

    expect(deId(reciboCon([conDias], datos), 'c1')?.monto).toBe(20_000);
  });
});

describe('finiquito: anticipos, deudas y préstamos (PL-8f)', () => {
  it('el saldo completo del anticipo se descuenta después de los embargos, hasta lo disponible', () => {
    const datos = datosDe([comun('c1'), deuda('d1', 'anticipo', 80_000)]);
    const recibo = reciboCon([VACACIONES], datos);

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 65_000, pendienteNoDescontado: 15_000 });
    expect(codigos(recibo)).toContain('saldo_de_deuda_sin_cubrir');
    expect(recibo.neto).toBe(0);
  });

  it('el aguinaldo y el Bono 14 no responden por un anticipo sin la autorización guardada', () => {
    const recibo = reciboCon([VACACIONES, AGUINALDO], datosDe([deuda('d1', 'anticipo', 250_000)]));

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 150_000 });
    expect(recibo.neto).toBe(200_000);
  });

  it('con la autorización guardada el anticipo toma el aguinaldo, pero nunca la indemnización', () => {
    const politica = {
      saldoDeAnticipos: 'descontar',
      anticipoContraAguinaldoYBono14: true,
      limiteDeVoluntariosPct: null,
    } as const;
    const recibo = reciboCon(
      [VACACIONES, AGUINALDO, deIndemnizacion(400_000)],
      datosDe([deuda('d1', 'anticipo', 900_000)], { politica }),
    );

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 300_000, pendienteNoDescontado: 600_000 });
    expect(recibo.neto).toBe(400_000);
  });

  it('con «conservar» el saldo queda vigente: la línea sale en cero con todo pendiente y el aviso', () => {
    const politica = {
      saldoDeAnticipos: 'conservar',
      anticipoContraAguinaldoYBono14: false,
      limiteDeVoluntariosPct: null,
    } as const;
    const recibo = reciboCon([VACACIONES], datosDe([deuda('d1', 'anticipo', 40_000)], { politica }));

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 0, pendienteNoDescontado: 40_000 });
    expect(codigos(recibo)).toContain('saldo_de_deuda_sin_cubrir');
    expect(recibo.neto).toBe(100_000);
  });

  it('un préstamo de tercero solo toma hasta el límite del art. 96 de lo salarial', () => {
    const recibo = reciboCon([VACACIONES, AGUINALDO], datosDe([deuda('p1', 'prestamo_de_tercero', 500_000)]));

    expect(deId(recibo, 'p1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 465_000 });
    expect(codigos(recibo)).toContain('saldo_de_deuda_sin_cubrir');
  });

  it('el límite de voluntarios de la empresa baja el tope, pero nunca lo sube sobre el de ley', () => {
    const con = (limite: string) =>
      ({
        politica: {
          saldoDeAnticipos: 'descontar',
          anticipoContraAguinaldoYBono14: false,
          limiteDeVoluntariosPct: limite,
        },
      }) as const;
    const menor = reciboCon([VACACIONES], datosDe([deuda('p1', 'prestamo_de_tercero', 500_000)], con('20.0000')));
    const mayor = reciboCon([VACACIONES], datosDe([deuda('p1', 'prestamo_de_tercero', 500_000)], con('60.0000')));

    expect(deId(menor, 'p1')?.monto).toBe(20_000);
    expect(deId(mayor, 'p1')?.monto).toBe(35_000);
    expect(codigos(mayor)).toContain('limite_de_voluntarios_sobre_el_tope');
  });

  it('la cuota sindical no se descuenta en el finiquito', () => {
    const recibo = reciboCon([VACACIONES], datosDe([deuda('s1', 'cuota_sindical', 50_000)]));

    expect(deId(recibo, 's1')).toBeUndefined();
    expect(recibo.neto).toBe(100_000);
  });

  it('el neto nunca queda negativo con todo junto', () => {
    const datos = datosDe([
      deAlimentos('a1'),
      comun('c1'),
      deuda('d1', 'anticipo', 999_999),
      deuda('p1', 'prestamo_de_tercero', 999_999),
    ]);
    const recibo = reciboCon([VACACIONES, AGUINALDO], datos);

    expect(recibo.neto).toBeGreaterThanOrEqual(0);
  });
});

describe('finiquito: ajustar una línea a mano (PL-8f)', () => {
  it('un embargo fijado a mano por encima del tope se respeta y avisa que impide aprobar', () => {
    const fijada = lineaDe(conceptoDe('embargo_judicial'), {
      monto: 50_000,
      origen: 'ajuste_manual',
      descuentoProgramadoId: 'c1',
    });
    const datos = { ...CUOTAS, descuentos: datosDe([comun('c1')]) };

    const recalculo = recalcularCuotasDeFiniquito(datos, [VACACIONES, fijada]);

    expect(recalculo.lineas.find((l) => l.descuentoProgramadoId === 'c1')?.monto).toBe(50_000);
    expect(recalculo.avisosDeEmbargos.map(({ codigo }) => codigo)).toContain('embargo_fijado_excede_limite');
  });

  it('al recalcular se miden de nuevo los descuentos programados que se calcularon antes', () => {
    const datos = { ...CUOTAS, descuentos: datosDe([comun('c1')]) };
    const primero = reciboCon([VACACIONES], datos.descuentos);

    const recalculo = recalcularCuotasDeFiniquito(datos, primero.lineas);

    expect(recalculo.lineas.filter((l) => l.descuentoProgramadoId === 'c1')).toHaveLength(1);
    expect(recalculo.lineas.find((l) => l.descuentoProgramadoId === 'c1')?.monto).toBe(35_000);
  });
});
