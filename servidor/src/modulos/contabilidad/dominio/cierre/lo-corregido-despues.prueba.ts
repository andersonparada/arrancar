import { describe, expect, it } from 'vitest';
import { claseDeLaAnulacion } from '../hechos/anulaciones-de-lo-recogido.js';
import { explicacionDeLoCorregido, type CorregidoDespues } from './lo-corregido-despues.js';

const devuelto = (porCuenta: [string, number][], fecha = '2027-03-05'): CorregidoDespues => ({
  evento: { nombre: 'caja-chica.comprobante_quitado', datos: { motivo: 'devuelto_a_la_bandeja' } },
  fecha,
  glosa: 'Comprobante devuelto a la bandeja',
  porCuenta: new Map(porCuenta),
});

describe('desligar un cheque de apertura', () => {
  it('es retroactivo: el módulo lo olvida en todos los cortes', () => {
    const evento = {
      nombre: 'cuentas-por-pagar.pago_anulado',
      datos: { anulacionEnBancos: null, efecto: 'banco' },
    };

    expect(claseDeLaAnulacion(evento)).toBe('retroactiva');
  });
});

describe('explicar en el cierre lo corregido después', () => {
  it('dice el registro, cuándo se corrigió y cuánto, y propone el motivo', () => {
    const explicado = explicacionDeLoCorregido([devuelto([['caja', 112_000]])], {
      cuentaId: 'caja',
      diferenciaCentavos: -112_000,
    });

    expect(explicado?.texto).toContain('Comprobante devuelto a la bandeja (corregido el 05/03/2027, Q 1,120.00)');
    expect(explicado?.texto).not.toContain('Falta explicar');
    expect(explicado?.motivoPropuesto).toBe('Registro anterior al inicio, anulado el 05/03/2027; se corrigió ese día.');
  });

  it('mezclado con otra diferencia dice cuánto falta explicar', () => {
    const explicado = explicacionDeLoCorregido([devuelto([['caja', 112_000]])], {
      cuentaId: 'caja',
      diferenciaCentavos: -122_000,
    });

    expect(explicado?.texto).toContain('Falta explicar -Q 100.00.');
  });

  it('con varias fechas las nombra todas', () => {
    const explicado = explicacionDeLoCorregido([devuelto([['caja', 100]]), devuelto([['caja', 200]], '2027-04-01')], {
      cuentaId: 'caja',
      diferenciaCentavos: -300,
    });

    expect(explicado?.motivoPropuesto).toContain('05/03/2027, 01/04/2027');
  });

  it('no explica otra cuenta ni lo que el módulo cuenta por fecha', () => {
    const porFecha = { ...devuelto([['caja', 100]]), evento: { nombre: 'otro.anulado', datos: {} } };

    expect(
      explicacionDeLoCorregido([devuelto([['banco', 1]])], { cuentaId: 'caja', diferenciaCentavos: 1 }),
    ).toBeNull();
    expect(explicacionDeLoCorregido([porFecha], { cuentaId: 'caja', diferenciaCentavos: 1 })).toBeNull();
  });
});
