import { describe, expect, it } from 'vitest';
import { codigos, comun, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';

const VACACIONES = delSistema('vacaciones_compensadas', 100_000);
const AGUINALDO = delSistema('aguinaldo', 200_000);
const CON_AUTORIZACION = {
  saldoDeAnticipos: 'descontar',
  anticipoContraAguinaldoYBono14: true,
  limiteDeVoluntariosPct: null,
} as const;
const CONSERVAR = { ...CON_AUTORIZACION, saldoDeAnticipos: 'conservar' } as const;

const avisoDeSaldo = (recibo: ReturnType<typeof reciboCon>) =>
  recibo.avisos.find(({ codigo }) => codigo === 'saldo_de_deuda_sin_cubrir');

describe('finiquito: la deuda con el patrono solo toma la parte embargable (CT art. 99, último párrafo)', () => {
  it('una deuda mayor que la parte embargable retiene solo esa parte y avisa del resto con causa de límite legal', () => {
    const datos = datosDe([deuda('d1', 'deuda_con_el_patrono', 500_000)], { politica: CON_AUTORIZACION });
    const recibo = reciboCon([VACACIONES, AGUINALDO], datos);

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 35_000, pendienteNoDescontado: 465_000 });
    expect(avisoDeSaldo(recibo)).toMatchObject({ detalle: 'd1', clase: 'deuda_con_el_patrono', causa: 'limite_legal' });
  });

  it('nunca toma el aguinaldo ni el Bono 14, aunque haya autorización para los anticipos', () => {
    const datos = datosDe([deuda('d1', 'deuda_con_el_patrono', 900_000)], { politica: CON_AUTORIZACION });

    expect(reciboCon([AGUINALDO], datos).neto).toBe(200_000);
  });

  it('comparte la parte embargable con los embargos: tras un embargo común no queda nada para la deuda', () => {
    const datos = datosDe([comun('c1'), deuda('d1', 'deuda_con_el_patrono', 50_000)]);
    const recibo = reciboCon([VACACIONES], datos);

    expect(deId(recibo, 'c1')?.monto).toBe(35_000);
    expect(deId(recibo, 'd1')).toMatchObject({ monto: 0, pendienteNoDescontado: 50_000 });
  });

  it('va antes que los préstamos de terceros cuando se reparte la capacidad', () => {
    const datos = datosDe([deuda('p1', 'prestamo_de_tercero', 40_000), deuda('d1', 'deuda_con_el_patrono', 30_000)]);
    const recibo = reciboCon([VACACIONES], datos);

    expect(deId(recibo, 'd1')?.monto).toBe(30_000);
    expect(deId(recibo, 'p1')).toMatchObject({ monto: 5_000, pendienteNoDescontado: 35_000 });
  });

  it('el anticipo, en cambio, sigue tomando hasta lo disponible y su aviso dice que no hubo de dónde', () => {
    const recibo = reciboCon([VACACIONES], datosDe([deuda('a1', 'anticipo', 500_000)]));

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 400_000 });
    expect(avisoDeSaldo(recibo)).toMatchObject({ clase: 'anticipo', causa: 'sin_disponible' });
  });

  it('un préstamo de tercero avisa con su clase y el límite legal', () => {
    const recibo = reciboCon([VACACIONES], datosDe([deuda('p1', 'prestamo_de_tercero', 500_000)]));

    expect(avisoDeSaldo(recibo)).toMatchObject({ clase: 'prestamo_de_tercero', causa: 'limite_legal' });
  });

  it('con «conservar» la causa es que la empresa lo conserva, en la deuda y en el anticipo', () => {
    const deuda1 = reciboCon(
      [VACACIONES],
      datosDe([deuda('d1', 'deuda_con_el_patrono', 40_000)], { politica: CONSERVAR }),
    );
    const anticipo = reciboCon([VACACIONES], datosDe([deuda('a1', 'anticipo', 40_000)], { politica: CONSERVAR }));

    expect(avisoDeSaldo(deuda1)).toMatchObject({ causa: 'conservado_por_la_empresa' });
    expect(avisoDeSaldo(anticipo)).toMatchObject({ causa: 'conservado_por_la_empresa' });
  });
});

describe('finiquito: salario que no se puede comparar con el mínimo (por hora o a destajo sin datos)', () => {
  it('con la lectura literal se retiene según la orden y sale el aviso de que no se conoce el mínimo', () => {
    const datos = datosDe([comun('c1')], { salarioComparable: false });
    const recibo = reciboCon([VACACIONES], datos);

    expect(deId(recibo, 'c1')?.monto).toBe(35_000);
    expect(codigos(recibo)).toContain('embargo_sin_minimo_conocido');
  });

  it('comparado y por encima del mínimo no hay aviso; comparado y en el mínimo o menos no hay embargo común', () => {
    const arriba = reciboCon([VACACIONES], datosDe([comun('c1')], { salarioComparable: true }));
    const abajo = reciboCon([VACACIONES], datosDe([comun('c1')], { salarioComparable: true, noSuperaElMinimo: true }));

    expect(codigos(arriba)).not.toContain('embargo_sin_minimo_conocido');
    expect(deId(abajo, 'c1')).toMatchObject({ monto: 0 });
    expect(codigos(abajo)).toContain('embargo_sin_margen');
  });
});
