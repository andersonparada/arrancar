import { describe, expect, it } from 'vitest';
import { lineaVacia } from './edicion-de-partida';
import { cuentaDePrueba } from './cuentas-de-prueba';
import type { LineaDePartida } from '../servicios/partidas.api';
import { erroresDeLineas, opcionesDeCuentas, opcionesDeTerceros } from './opciones-de-partida';

describe('opciones de una partida', () => {
  it('ofrece solo cuentas de detalle y activas, con su código', () => {
    const cuentas = [
      cuentaDePrueba('1', { esDeDetalle: false }),
      cuentaDePrueba('1.1', { esDeDetalle: true }),
      cuentaDePrueba('1.2', { esDeDetalle: true, activo: false }),
    ];
    expect(opcionesDeCuentas(cuentas)).toEqual([{ valor: 'id-1.1', texto: '1.1 · Cuenta 1.1' }]);
  });

  it('conserva la cuenta inactiva que ya usa el borrador', () => {
    const inactiva = cuentaDePrueba('1.2', { esDeDetalle: true, activo: false });
    const linea = { cuentaId: inactiva.id } as LineaDePartida;
    expect(opcionesDeCuentas([inactiva])).toHaveLength(0);
    expect(opcionesDeCuentas([inactiva], [linea])).toHaveLength(1);
  });

  it('ordena a los terceros por nombre y deja «Sin tercero» primero', () => {
    const opciones = opcionesDeTerceros([
      { id: '2', nombreMostrar: 'Zeta' },
      { id: '1', nombreMostrar: 'Álamo' },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['Sin tercero', 'Álamo', 'Zeta']);
  });

  it('dice de qué fila es cada error, contando solo las líneas con datos', () => {
    const lineas = [
      { ...lineaVacia(), cuentaId: 'a', debe: '5' },
      lineaVacia(),
      { ...lineaVacia(), debe: '7' },
      { ...lineaVacia(), debe: '9' },
    ];
    const errores = {
      glosa: 'Falta',
      'lineas.1.cuentaId': 'Elija una cuenta.',
      'lineas.2.cuentaId': 'Elija una cuenta.',
      lineas: 'Escriba al menos una línea.',
    };
    expect(erroresDeLineas(errores, lineas)).toEqual([
      'Línea 3: Elija una cuenta.',
      'Línea 4: Elija una cuenta.',
      'Escriba al menos una línea.',
    ]);
  });
});
