import { describe, expect, it } from 'vitest';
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

  it('separa los errores de las líneas de los demás', () => {
    const errores = { glosa: 'Falta', 'lineas.0.cuentaId': 'Elija una cuenta.', lineas: 'Escriba al menos una línea.' };
    expect(erroresDeLineas(errores)).toEqual(['Elija una cuenta.', 'Escriba al menos una línea.']);
  });
});
