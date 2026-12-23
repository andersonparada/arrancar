import { beforeEach, describe, expect, it } from 'vitest';
import { lineaDePrueba } from '../../../pruebas/escenario-de-costos.soporte.js';
import {
  armarMejoras,
  solicitudDeMejora,
  type EscenarioDeMejoras,
} from '../../../pruebas/escenario-de-mejoras.soporte.js';

/** CT-ORI-g, C-7: una mejora o rebaja con notas de crédito no se fecha antes que ellas. Hoy es el 15/06/2027. */
let e: EscenarioDeMejoras;
let activoId: string;

beforeEach(async () => {
  e = armarMejoras();
  activoId = (await e.activoEnUso()).id.valor;
});

/** Una rebaja o mejora fechada el `fecha` que junta las notas dadas. */
const conNotas = (fecha: string, ...notas: { emision: string; marcada?: boolean }[]) => {
  const lineas = notas.map(({ emision, marcada = true }) => {
    const linea = lineaDePrueba({
      tipoDeDocumento: 'nota_de_credito',
      esActivoFijo: marcada,
      facturaCapitalizada: true,
      fechaEmision: emision,
      costoCentavos: 10_000,
    });
    e.lineas.sembrar(linea);
    return { lineaId: linea.lineaId, montoCentavos: -10_000, claseDeCosto: null };
  });
  return e.registrar(activoId, solicitudDeMejora({ clase: 'costo_posterior', fecha, costosManuales: [], lineas }));
};

const rechazoPor = (fecha: string) => ({
  codigo: 'fecha_anterior_a_la_nota',
  message: `La fecha no puede ser anterior a la de la nota de crédito (${fecha}).`,
});

describe('la fecha de una mejora con notas de crédito', () => {
  it.each([
    ['con marca de activo fijo', true],
    ['sin marca', false],
  ])('%s: antes de la nota se rechaza y el mismo día se acepta', async (_caso, marcada) => {
    await expect(conNotas('2027-06-09', { emision: '2027-06-10', marcada })).rejects.toMatchObject(
      rechazoPor('10/06/2027'),
    );
    await expect(conNotas('2027-06-10', { emision: '2027-06-10', marcada })).resolves.toMatchObject({
      monto: '-100.00',
    });
  });

  it('con varias notas rige la más reciente', async () => {
    const notas = [{ emision: '2027-06-12' }, { emision: '2027-06-01' }];

    await expect(conNotas('2027-06-11', ...notas)).rejects.toMatchObject(rechazoPor('12/06/2027'));
  });

  it('de una nota emitida antes del inicio de la empresa rige el inicio', async () => {
    Object.assign(e.dependencias.cargaInicial.estado, { fechaDeInicio: '2027-06-12' });

    await expect(conNotas('2027-06-11', { emision: '2027-05-01' })).rejects.toMatchObject(rechazoPor('12/06/2027'));
    await expect(conNotas('2027-06-12', { emision: '2027-05-01' })).resolves.toMatchObject({ monto: '-100.00' });
  });
});
