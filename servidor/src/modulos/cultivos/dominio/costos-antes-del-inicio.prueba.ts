import { describe, expect, it } from 'vitest';
import {
  FechaDeInicioConCostosDeCultivos,
  textoDeCostosAnterioresEnElCierre,
  textoDeRechazoDeFecha,
  TIPOS_DE_COSTO_ANTERIOR,
  type CostoAnterior,
  type TipoDeCostoAnterior,
} from './costos-antes-del-inicio.js';

const costo = (tipo: TipoDeCostoAnterior, primera = '2027-01-05', cantidad = 1): CostoAnterior => ({
  tipo,
  cantidad,
  primera,
});
const rechazo = (costos: CostoAnterior[], inicioContable: string | null = null) =>
  textoDeRechazoDeFecha({ costos, fechaDeInicio: '2027-02-01', inicioContable });

const COMPRAS = 'No sume las compras: asígnelas otra vez y entrarán con fecha del 01/02/2027.';
const COSECHAS = 'Reste lo que ya había salido en cosechas y pérdidas.';
const BODEGA = 'Revise también el saldo inicial de la bodega.';
const REABRIR = 'reabra los ciclos cerrados';

describe('rechazo de la fecha de inicio con costos', () => {
  it('el camino completo, con la contabilidad ya empezada', () => {
    const costos = [costo('cosecha'), costo('compra'), costo('aplicacion'), costo('labor', '2027-01-05')];

    expect(rechazo(costos, '2027-01-01')).toBe(
      'Cultivos ya tiene registros de antes del 01/02/2027: 1 labor, 1 aplicación de insumos, 1 compra asignada y 1 cosecha. El primero es del 05/01/2027. Elija esa fecha o una anterior. La contabilidad ya empezó el 01/01/2027: antes de anular algo, hable con su contador. Si de verdad empieza el 01/02/2027, anule esos registros, cambie la fecha y corrija el saldo inicial de cada ciclo a lo que llevaba en proceso al 31/01/2027. No sume las compras: asígnelas otra vez y entrarán con fecha del 01/02/2027. Reste lo que ya había salido en cosechas y pérdidas. Revise también el saldo inicial de la bodega.',
    );
  });

  it('la frase del contador solo sale si la contabilidad empezó antes de la fecha nueva', () => {
    for (const inicio of [null, '2027-02-01']) expect(rechazo([costo('labor')], inicio)).not.toContain('contador');
  });

  it.each([
    ['labor', []],
    ['compra', [COMPRAS]],
    ['cosecha', [COSECHAS, BODEGA]],
    ['perdida', [COSECHAS]],
    ['aplicacion', [BODEGA]],
    ['cierre', [REABRIR]],
  ] as const)('con solo %s agrega lo suyo', (tipo, esperadas) => {
    const texto = rechazo([costo(tipo)]);

    const presentes = [COMPRAS, COSECHAS, BODEGA, REABRIR].filter((frase) => texto.includes(frase));
    expect(presentes).toEqual([...esperadas]);
  });

  it('con todos los tipos los nombra en orden, en plural, y da los detalles', () => {
    const costos = [...TIPOS_DE_COSTO_ANTERIOR].reverse().map((tipo) => costo(tipo, '2027-01-02', 2));

    const error = new FechaDeInicioConCostosDeCultivos({ costos, fechaDeInicio: '2027-02-01', inicioContable: null });

    expect(error.message).toMatch(/: 2 labores, 2 aplicaciones de insumos, .* y 2 inicios de producción\. /);
    expect(error.message.indexOf(COMPRAS)).toBeLessThan(error.message.indexOf(COSECHAS));
    expect(error.message.indexOf(COSECHAS)).toBeLessThan(error.message.indexOf(BODEGA));
    expect(error.detalles).toMatchObject({ cantidad: 24, primera: '2027-01-02', porTipo: { labor: 2, cierre: 2 } });
  });

  it('el texto de la revisión no menciona al contador', () => {
    const texto = textoDeCostosAnterioresEnElCierre({ costos: [costo('cierre')], fechaDeInicio: '2027-02-01' });

    expect(texto).toBe(
      'Hay registros de Cultivos de antes del 01/02/2027: 1 cierre de ciclo. El primero es del 05/01/2027. Antes de cerrar la carga, reabra los ciclos cerrados, anule esos registros y corrija el saldo inicial de sus ciclos a lo que llevaban en proceso al 31/01/2027, o corrija la fecha de inicio.',
    );
  });
});
