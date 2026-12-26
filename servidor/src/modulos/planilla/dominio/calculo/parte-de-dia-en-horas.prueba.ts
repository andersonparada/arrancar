/** El centavo de 2 de 6 horas (dictamen del contador, 2026-12-26): la parte guardada se lee como su fracción. */
import { describe, expect, it } from 'vitest';
import { dia, entradaDelCaso, jornalDe } from './complementos.soporte.js';
import { parteDeTexto } from './dinero.js';
import { montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from './entrada.js';
import { NADA_PAGADO } from './ya-pagado.js';

const LUNES = '2026-03-02';
const JORNAL = jornalDe(12_800);
const conPrecio = (cantidad: string) => dia({ fecha: LUNES, precio: '128.0000', cantidad });

const reciboDeUnDia = (novedades: NovedadDeCalculo[]) =>
  reciboDe(entradaDelCaso({ condicion: JORNAL, novedades, reglas: { complementoAlMinimo: 'apagado' } }));

describe('la parte del día que viene de horas', () => {
  it.each([
    ['0.1667', 2_133],
    ['0.3333', 4_267],
    ['0.6667', 8_533],
    ['0.8333', 10_667],
  ])('con jornal de Q128, %s del día paga %i centavos', (cantidad, centavos) => {
    const lineas = reciboDeUnDia([conPrecio(cantidad)]).lineas;

    expect(lineas.find((linea) => linea.novedadId !== null)?.monto).toBe(centavos);
  });

  it('lee cuartos de hora de jornadas de hasta 9 horas y deja lo demás como está', () => {
    expect(parteDeTexto('0.2778')).toEqual({ num: 5n, den: 18n });
    expect(parteDeTexto('0.3334')).toEqual({ num: 1667n, den: 5000n });
    expect(parteDeTexto('6.00')).toEqual({ num: 6n, den: 1n });
  });

  it('en la complementaria de un día ya aprobado en Q42.66 no sale un centavo de complemento', () => {
    const aprobada = { ...conPrecio('0.3333'), id: 'aprobada' };
    const olvidada = { ...conPrecio('0.6667'), id: 'olvidada' };
    const entrada = entradaDelCaso({
      condicion: JORNAL,
      novedades: [olvidada],
      cambios: { complementaria: true, yaPagado: { ...NADA_PAGADO, novedades: [aprobada] } },
    });

    expect(montoDe(reciboDe(entrada), 'COMPL_JORNAL')).toBe(0);
  });
});
