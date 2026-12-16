import { describe, expect, it } from 'vitest';
import { datosParaCargar, edicionDe, edicionNueva, erroresDeSaldo, montosEscritos } from './edicion-de-saldo';
import { saldoDeEjemplo } from './soporte-de-saldos.soporte';

describe('edición del saldo inicial', () => {
  it('al corregir, un monto en cero se ve vacío y el resto se conserva', () => {
    const edicion = edicionDe(saldoDeEjemplo());
    expect(edicion.id).toBe('s1');
    expect(edicion.montos.ordinarioDesdeDic).toBe('');
    expect(edicion.montos.ordinarioDesdeJul).toBe('1500.00');
  });

  it('solo se mandan los montos escritos, con punto decimal', () => {
    const edicion = edicionNueva('t1');
    edicion.montos.provisionBono14 = ' 250,5 ';
    expect(montosEscritos(edicion)).toEqual({ provisionBono14: '250.5' });
    expect(datosParaCargar(edicion)).toMatchObject({ trabajadorId: 't1', provisionBono14: '250.5' });
  });

  it('todo vacío no manda montos', () => {
    expect(montosEscritos(edicionNueva())).toEqual({});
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
});
