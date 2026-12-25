import { describe, expect, it } from 'vitest';
import type { CarteraAlCorte } from './reportes-de-cartera/cartera-al-corte.js';
import { saldosDeClientes } from './saldos-para-contabilidad.js';

const cliente = { clienteId: 'c1', clienteNombre: 'Molino', nit: null };
const documento = (cambios: object) => ({ ...cliente, lado: 'cargo', esSaldoInicial: false, ...cambios });

const cartera = (documentos: object[], recibos: object[] = []) =>
  ({ documentos, recibos }) as unknown as CarteraAlCorte;

const montos = (datos: CarteraAlCorte) => saldosDeClientes(datos).map((s) => [s.rol, s.montoCentavos]);

describe('los saldos de clientes para Contabilidad', () => {
  it('separa lo que se debe de lo que está a favor', () => {
    const datos = cartera(
      [documento({ saldoCentavos: 5000 }), documento({ saldoCentavos: 3000 })],
      [{ ...cliente, saldoCentavos: 1000 }],
    );

    expect(montos(datos)).toEqual([
      ['clientes', 8000],
      ['anticipos_de_clientes', -1000],
    ]);
  });

  it('la nota sin aplicar resta en Clientes y lo que ya estaba a favor va a Anticipos', () => {
    const datos = cartera([
      documento({ saldoCentavos: 5000 }),
      documento({ lado: 'abono', saldoCentavos: 5000 }),
      documento({ lado: 'abono', esSaldoInicial: true, saldoCentavos: 700 }),
    ]);

    expect(montos(datos)).toEqual([['anticipos_de_clientes', -700]]);
  });
});
