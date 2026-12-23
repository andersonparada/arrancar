import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarMejoras,
  solicitudDeMejora,
  type EscenarioDeMejoras,
} from '../../../pruebas/escenario-de-mejoras.soporte.js';
import { lineaDePrueba } from '../../../pruebas/escenario-de-costos.soporte.js';

let e: EscenarioDeMejoras;
let activoId: string;

/** Activo de Q250,000.00 con mayo cerrado: Q11,250.00 de acumulada contable y Q12,500.01 de fiscal. */
beforeEach(async () => {
  e = armarMejoras();
  const activo = await e.activoEnUso();
  activoId = activo.id.valor;
  const tramos = await e.vigentes(activoId);
  e.cierres.ultimoMes = '2027-05-01';
  e.historial.porActivo.set(activoId, {
    depreciadoPorTramo: new Map(tramos.map((t) => [t.id, t.libro === 'contable' ? 1_125_000 : 1_250_001])),
    acumuladaCentavos: { contable: 1_125_000, fiscal: 1_250_001 },
  });
});

const nota = (fecha: string, centavos: number) => {
  const linea = lineaDePrueba({
    tipoDeDocumento: 'nota_de_credito',
    facturaCapitalizada: true,
    costoCentavos: centavos,
  });
  e.lineas.sembrar(linea);
  return e.registrar(
    activoId,
    solicitudDeMejora({
      clase: 'costo_posterior',
      fecha,
      costosManuales: [],
      lineas: [{ lineaId: linea.lineaId, montoCentavos: -centavos, claseDeCosto: null }],
    }),
  );
};

const mejora = (fecha: string, clase: 'mejora' | 'costo_posterior' = 'mejora') =>
  e.registrar(activoId, solicitudDeMejora({ clase, fecha }));

const RECHAZO = {
  codigo: 'mejora_anterior_a_una_nota',
  message:
    'El activo tiene una nota de crédito del 10/06/2027 que pasó de su valor en libros, contable o fiscal. ' +
    'Anule esa nota, registre la mejora y vuelva a aplicar la nota. La fecha del documento no cambia.',
};

describe('una mejora que suma, registrada después de una nota (CT-ORI-e, C-6)', () => {
  it('se rechaza con fecha anterior a una nota con exceso, sin guardar ni publicar nada', async () => {
    await nota('2027-06-10', 24_000_000);
    const tramos = await e.vigentes(activoId);
    e.publicador.publicados.length = 0;

    await expect(mejora('2027-06-05')).rejects.toMatchObject(RECHAZO);
    await expect(mejora('2027-06-05', 'costo_posterior')).rejects.toMatchObject(RECHAZO);

    expect(await e.costos.vigentesDeActivo(activoId)).toHaveLength(2);
    expect(await e.vigentes(activoId)).toEqual(tramos);
    expect(e.publicador.publicados).toEqual([]);
  });

  it('se rechaza también si el exceso es solo fiscal', async () => {
    const guardada = await nota('2027-06-10', 23_840_000);
    expect(guardada.excesoContable).toBe('0.00');

    await expect(mejora('2027-06-05')).rejects.toMatchObject(RECHAZO);
  });

  it('se acepta con la misma fecha de la nota', async () => {
    await nota('2027-06-10', 24_000_000);

    await expect(mejora('2027-06-10')).resolves.toMatchObject({ monto: '50000.00' });
  });

  it('se acepta si la nota no dejó exceso, si está anulada o si es anterior', async () => {
    await nota('2027-06-10', 100_000);
    await expect(mejora('2027-06-05')).resolves.toMatchObject({ monto: '50000.00' });

    const conExceso = await nota('2027-06-11', 29_000_000);
    await e.anular(conExceso.id);
    await expect(mejora('2027-06-08')).resolves.toMatchObject({ monto: '50000.00' });

    await nota('2027-06-09', 34_000_000);
    await expect(mejora('2027-06-12')).resolves.toMatchObject({ monto: '50000.00' });
  });
});
