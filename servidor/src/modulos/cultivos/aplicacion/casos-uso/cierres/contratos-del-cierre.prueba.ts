import { describe, expect, it } from 'vitest';
import {
  cicloNuevo,
  CONTRATO,
  contratoEnEspecie,
  operador,
  PARCELA,
} from '../../../pruebas/escenario-de-renta.soporte.js';
import { ContratosDeRentaFijos, RentasDelCicloEnMemoria } from '../../../pruebas/dobles-de-rentas-del-cierre.js';
import { ContratosDelCierre } from './contratos-del-cierre.js';

describe('los contratos del cierre', () => {
  it('el que solo tiene renta ya anotada se lee con las parcelas del ciclo, para saber cuándo manda', async () => {
    const contratos = new ContratosDeRentaFijos();
    contratos.contratos = [{ ...contratoEnEspecie(), formaDeRenta: 'especie_porcentaje' }];
    contratos.enEspecieDeParcelas = async () => [];
    const rentas = new RentasDelCicloEnMemoria();
    rentas.devengos.set(CONTRATO, []);

    const [vencido] = await new ContratosDelCierre({ contratos, rentas }).enPorcentaje(operador, {
      ...{ ciclo: cicloNuevo(), fecha: '2027-06-01', cosechas: new Map() },
    });

    expect(vencido?.cubiertas.map(({ parcelaId }) => parcelaId)).toEqual([PARCELA]);
  });
});
