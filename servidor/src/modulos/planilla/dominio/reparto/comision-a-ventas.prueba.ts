import { describe, expect, it } from 'vitest';
import { comisionDe, entradaDeSoloComision } from '../calculo/comisiones.soporte.js';
import { reciboDe } from '../calculo/entrada-de-ejemplo.soporte.js';
import { repartirElRecibo } from './repartir-el-recibo.js';
import { SIN_TRABAJO } from './tipos.js';

describe('reparto de las comisiones (PL-COM)', () => {
  it('la comisión, su sexta parte, su complemento y sus cargas van a ventas; la bonificación, al destino de la persona', () => {
    const entrada = entradaDeSoloComision({ novedades: [comisionDe('2027-07-31', '3000.00')] });
    const { lineas, diasPagados } = reciboDe(entrada);
    const persona = { destino: 'produccion' as const, localidadId: 'finca', departamentoId: 'area' };
    const recibo = { lineas, diasPagados, periodo: entrada.periodo, persona };
    const { partesPorLinea } = repartirElRecibo(recibo, { trabajo: SIN_TRABAJO, conCultivos: false });
    const destinoDe = (codigo: string) =>
      partesPorLinea[lineas.findIndex((linea) => linea.codigo === codigo)]!.map(({ destino }) => destino);

    for (const codigo of ['COMISION', 'SEPTIMO_COMIS', 'COMPL_COMISION', 'IGSS_PATRONAL', 'PROV_AGUINALDO']) {
      expect([codigo, destinoDe(codigo)]).toEqual([codigo, ['ventas']]);
    }
    expect(destinoDe('BONIF_INCENTIVO')).toEqual(['produccion']);
  });
});
