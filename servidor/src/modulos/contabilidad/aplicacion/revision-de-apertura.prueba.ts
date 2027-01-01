import { describe, expect, it } from 'vitest';
import type { CuadreDeLaPuente } from '../dominio/apertura.js';
import { revisionDeLaApertura } from './revision-de-apertura.js';

const cuadre: CuadreDeLaPuente = {
  modulos: [
    { modulo: 'bancos', nombreDelModulo: 'Bancos', saldoNetoCentavos: 1_000_000, montosReservados: false },
    { modulo: 'planilla', nombreDelModulo: 'Planilla', saldoNetoCentavos: -300_000, montosReservados: true },
  ],
  deLosModulosCentavos: 700_000,
  efectivoContadoCentavos: 0,
  delContadorCentavos: 0,
  diferenciaCentavos: -700_000,
  hayPartidaDelContador: true,
};

const revisar = () =>
  revisionDeLaApertura({
    fechaDeInicio: '2027-01-01',
    aperturas: [],
    cuadre,
    sinEnlace: [],
    fechaDeLaCargaSiDifiere: null,
    perdidas: [],
  });

describe('la revisión de la apertura con un módulo que reserva sus montos', () => {
  it('no da la cifra de Planilla ni el total de los módulos ni lo del contador: queda la diferencia de la puente', () => {
    const cifras = revisar().cifras.map(({ clave }) => clave);

    expect(cifras).toEqual(['saldo_de_bancos', 'diferencia_en_la_puente']);
  });

  it('sin módulos reservados sigue el desglose completo', () => {
    const abierto = { ...cuadre, modulos: cuadre.modulos.map((modulo) => ({ ...modulo, montosReservados: false })) };

    const cifras = revisionDeLaApertura({
      fechaDeInicio: '2027-01-01',
      aperturas: [],
      cuadre: abierto,
      sinEnlace: [],
      fechaDeLaCargaSiDifiere: null,
      perdidas: [],
    }).cifras;

    expect(cifras.find(({ clave }) => clave === 'saldos_de_los_modulos')?.valor).toBe('7000.00');
    expect(cifras.map(({ clave }) => clave)).toContain('puente_del_contador');
  });

  it('el mensaje de la puente deja el desglose de Planilla sin monto', () => {
    const mensaje = revisar().hallazgos.find(({ codigo }) => codigo === 'puente_de_apertura_no_cuadra')!.mensaje;

    expect(mensaje).toContain('Bancos Q 10,000.00');
    expect(mensaje).toContain('Planilla (monto reservado)');
    expect(mensaje).not.toContain('3000.00');
    expect(mensaje).toMatch(/^Falta pasar Q 7,000\.00 a capital\. Lo hace su contador\./);
    expect(mensaje).not.toContain('-Q 7,000.00');
  });
});

describe('lo que se hace con la puente', () => {
  it('dice cómo se escribe la apertura y lleva a la partida con su tipo y su fecha', () => {
    const hallazgo = revisar().hallazgos.find(({ codigo }) => codigo === 'puente_de_apertura_no_cuadra')!;

    expect(hallazgo.mensaje).toContain('pase a capital lo que quedó en la cuenta puente');
    expect(hallazgo.destino).toEqual({
      ruta: '/contabilidad/partidas/nueva?tipo=apertura&fecha=2027-01-01',
      texto: 'Escribir la partida de apertura',
    });
  });
});
