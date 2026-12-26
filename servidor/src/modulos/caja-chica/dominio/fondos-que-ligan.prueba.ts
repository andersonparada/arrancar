import { describe, expect, it } from 'vitest';
import {
  movimientosLigadosAFondos,
  type CambioLigado,
  type MovimientoDeUnFondo,
  type ReposicionLigada,
} from './fondos-que-ligan.js';

const SIN_USO = { comprobantes: 0, arqueos: 0, reposiciones: 0, vales: 0 };
const CIFRAS = { montoCentavos: 100_000, pendienteCentavos: 0, valesCentavos: 0 };

const cambio = (cambios: Partial<CambioLigado> = {}): CambioLigado => ({
  clase: 'cambio',
  tipo: 'apertura',
  anulado: false,
  montoCentavos: 40_000,
  fondoCerrado: false,
  cifras: CIFRAS,
  uso: SIN_USO,
  otrosCambios: 0,
  ...cambios,
});

const reposicion = (cambios: Partial<ReposicionLigada> = {}): ReposicionLigada => ({
  clase: 'reposicion',
  anulado: false,
  montoCentavos: 40_000,
  fondoCerrado: false,
  cifras: CIFRAS,
  ...cambios,
});

const casoDe = (documento: MovimientoDeUnFondo['documento'], conciliado = false) =>
  movimientosLigadosAFondos([{ movimientoId: 'm-1', conciliado, documento }])[0]?.liga.caso;

const USADO = { ...SIN_USO, vales: 1 };

describe('la liga de lo que generó Caja chica', () => {
  it.each([
    { caso: 'apertura sin uso', documento: cambio(), esperado: undefined },
    { caso: 'aumento sin uso', documento: cambio({ tipo: 'aumento', otrosCambios: 1 }), esperado: undefined },
    { caso: 'reposición que se cubre', documento: reposicion(), esperado: undefined },
    { caso: 'anulado', documento: cambio({ anulado: true, fondoCerrado: true }), esperado: undefined },
    { caso: 'fondo no visible', documento: undefined, esperado: 'fondo_no_asignado' },
    { caso: 'fondo cerrado', documento: cambio({ fondoCerrado: true, uso: USADO }), esperado: 'fondo_cerrado' },
    { caso: 'disminución', documento: cambio({ tipo: 'disminucion' }), esperado: 'fondo_disminucion' },
    { caso: 'apertura usada', documento: cambio({ uso: USADO }), esperado: 'fondo_usado' },
    { caso: 'apertura con otro cambio', documento: cambio({ otrosCambios: 1 }), esperado: 'fondo_usado' },
    { caso: 'aumento usado', documento: cambio({ tipo: 'aumento', uso: USADO }), esperado: 'fondo_usado' },
    {
      caso: 'aumento que deja sin monto',
      documento: cambio({ tipo: 'aumento', montoCentavos: 100_000 }),
      esperado: 'fondo_aumento_sin_saldo',
    },
    {
      caso: 'reposición sin efectivo',
      documento: reposicion({ cifras: { ...CIFRAS, valesCentavos: 70_000 } }),
      esperado: 'reposicion_sin_efectivo',
    },
  ])('$caso', ({ documento, esperado }) => {
    expect(casoDe(documento)).toBe(esperado);
  });

  it('cobrada va después de fondo cerrado y antes del efectivo', () => {
    const sinEfectivo = reposicion({ cifras: { ...CIFRAS, valesCentavos: 70_000 } });

    expect(casoDe(sinEfectivo, true)).toBe('reposicion_cobrada');
    expect(casoDe(reposicion({ fondoCerrado: true }), true)).toBe('fondo_cerrado');
    expect(casoDe(undefined, true)).toBe('fondo_no_asignado');
  });

  it('la apertura y el aumento cobrados mandan sobre el uso y el saldo, y quedan como «cobrado»', () => {
    const [liga] = movimientosLigadosAFondos([{ movimientoId: 'm-1', conciliado: true, documento: cambio() }]);

    expect(liga?.liga).toMatchObject({ situacion: 'cobrado', caso: 'fondo_apertura_cobrada' });
    expect(casoDe(cambio({ uso: USADO }), true)).toBe('fondo_apertura_cobrada');
    expect(casoDe(cambio({ tipo: 'aumento', montoCentavos: 100_000 }), true)).toBe('fondo_aumento_cobrado');
    expect(casoDe(cambio({ tipo: 'disminucion' }), true)).toBe('fondo_disminucion');
    expect(casoDe(cambio({ fondoCerrado: true }), true)).toBe('fondo_cerrado');
  });
});
