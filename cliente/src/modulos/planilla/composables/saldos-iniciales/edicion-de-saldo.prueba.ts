import { describe, expect, it } from 'vitest';
import { datosParaCargar, edicionDe, edicionNueva, erroresDeSaldo, montosEscritos } from './edicion-de-saldo';
import { saldoDeEjemplo } from './soporte-de-saldos.soporte';

describe('edición del saldo inicial', () => {
  it('lo guardado en Q0 llega confirmado; lo que se baja a Q0 se pregunta', () => {
    const edicion = edicionDe(
      saldoDeEjemplo({ aguinaldoPendientePeriodoAnterior: '0.00', bono14PendientePeriodoAnterior: '900.00' }),
    );
    expect(edicion.confirmaciones).toEqual({ aguinaldo: true, bono14: false });
    edicion.montos.bono14PendientePeriodoAnterior = '0';
    expect(Object.keys(erroresDeSaldo(edicion))).toEqual(['bono14PendienteEnCeroConfirmado']);
  });

  it('al corregir, un monto en cero se ve vacío y el resto se conserva', () => {
    const edicion = edicionDe(saldoDeEjemplo());
    expect(edicion.id).toBe('s1');
    expect(edicion.montos.ordinarioDesdeDic).toBe('');
    expect(edicion.montos.ordinarioDesdeJul).toBe('1500.00');
  });

  it('en los días suspendidos, sin declarar se ve vacío y cero se ve y se manda como cero', () => {
    const sinDeclarar = edicionDe(saldoDeEjemplo());
    const enCero = edicionDe(saldoDeEjemplo({ diasSuspendidosDesdeJul: '0.00', diasSuspendidosDesdeDic: '12.00' }));
    expect(sinDeclarar.montos.diasSuspendidosDesdeJul).toBe('');
    expect(montosEscritos(sinDeclarar).diasSuspendidosDesdeJul).toBeUndefined();
    expect(enCero.montos.diasSuspendidosDesdeJul).toBe('0');
    expect(montosEscritos(enCero)).toMatchObject({ diasSuspendidosDesdeJul: '0', diasSuspendidosDesdeDic: '12.00' });
  });

  it('los días suspendidos van completos, también los que ya estaban guardados', () => {
    const edicion = edicionDe(saldoDeEjemplo({ diasSuspendidosDesdeDic: '12.00' }));
    expect(erroresDeSaldo(edicion).diasSuspendidosDesdeDic).toBeUndefined();
    edicion.montos.diasSuspendidosDesdeDic = '12.5';
    expect(erroresDeSaldo(edicion).diasSuspendidosDesdeDic).toBe('Escriba días completos, sin decimales.');
  });

  it('solo se mandan los montos escritos, con punto decimal', () => {
    const edicion = edicionNueva('t1');
    edicion.montos.provisionBono14 = ' 250.5 ';
    expect(montosEscritos(edicion)).toEqual({ provisionBono14: '250.5' });
    expect(datosParaCargar(edicion)).toMatchObject({ trabajadorId: 't1', provisionBono14: '250.5' });
  });

  it('todo vacío no manda montos', () => {
    expect(montosEscritos(edicionNueva())).toEqual({});
  });

  it('los días gozados por adelantado se corrigen y se mandan; vacío no manda nada', () => {
    expect(montosEscritos(edicionDe(saldoDeEjemplo({ diasGozadosACuenta: '5.00' }))).diasGozadosACuenta).toBe('5.00');
    expect(montosEscritos(edicionDe(saldoDeEjemplo())).diasGozadosACuenta).toBeUndefined();
  });

  it('pide la persona al cargar y no al corregir', () => {
    expect(erroresDeSaldo(edicionNueva()).trabajadorId).toBeTruthy();
    expect(erroresDeSaldo(edicionDe(saldoDeEjemplo())).trabajadorId).toBeUndefined();
  });

  it('marca el monto que no es un número con dos decimales', () => {
    const edicion = edicionNueva('t1');
    edicion.confirmaciones = { aguinaldo: true, bono14: true };
    edicion.montos.isrRetenidoEnElAnio = 'abc';
    edicion.montos.provisionAguinaldo = '10.123';
    edicion.montos.provisionBono14 = '10.12';
    const errores = erroresDeSaldo(edicion);
    expect(Object.keys(errores).sort()).toEqual(['isrRetenidoEnElAnio', 'provisionAguinaldo']);
  });

  it('un número de días mal escrito o que no cabe se dice en su casilla y como días', () => {
    const edicion = edicionNueva('t1');
    edicion.confirmaciones = { aguinaldo: true, bono14: true };
    edicion.montos.diasDeVacacionesPendientes = 'cinco';
    edicion.montos.diasGozadosACuenta = '1000';
    edicion.montos.diasSuspendidosDesdeDic = '1,000';
    expect(erroresDeSaldo(edicion)).toEqual({
      diasDeVacacionesPendientes: 'Escriba los días con hasta dos decimales, por ejemplo 5.5.',
      diasGozadosACuenta: 'Son demasiados días: el máximo es 999.99.',
      diasSuspendidosDesdeDic: 'Son demasiados días: el máximo es 999.99.',
    });
  });
});
