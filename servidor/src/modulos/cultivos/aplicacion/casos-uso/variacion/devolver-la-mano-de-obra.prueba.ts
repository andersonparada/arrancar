import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { cicloDePrueba } from '../../../pruebas/ciclo-de-prueba.soporte.js';
import type { CostoEnVariacion } from '../../puertos/costos-de-planilla.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';
import { devolverLaManoDeObra } from './devolver-la-mano-de-obra.js';

const operador = operadorDePrueba();
const cargo: CostoEnVariacion = {
  cargoId: 'c1',
  planillaId: 'p',
  laborId: 'l1',
  fecha: '2026-05-17',
  fechaDelHecho: '2026-05-11',
  localidadId: 'finca',
  esReversa: false,
  montoCentavos: 1100,
};

async function devolver(pendientes: CostoEnVariacion[], primerDiaAbierto: string | null = null) {
  const auxiliar: FilaNuevaDelAuxiliar[] = [];
  const devuelta = await devolverLaManoDeObra(
    {
      costosDePlanilla: {
        enVariacion: async () => pendientes,
        labor: async () => ({ rubroId: 'mano-de-obra', parcelaId: null }),
      },
      auxiliar: { agregar: async (fila) => void auxiliar.push(fila) },
      fechas: { primerDiaAbierto: async () => primerDiaAbierto },
    },
    operador,
    cicloDePrueba(operador.empresaId),
  );
  return { auxiliar, ...devuelta };
}

describe('la mano de obra que llegó con la siembra cerrada, al reabrirla', () => {
  it('entra al auxiliar con su cargo como origen y sale de la variación', async () => {
    const { auxiliar, eventos, manoDeObra } = await devolver([cargo]);

    expect(auxiliar).toEqual([
      expect.objectContaining({ origen: 'planilla', origenId: 'c1', montoCentavos: 1100, fecha: '2026-05-17' }),
    ]);
    expect(manoDeObra).toEqual([{ planillaId: 'p', montoCentavos: 1100 }]);
    expect(eventos.map(({ nombre }) => nombre)).toEqual(['cultivos.costo_de_planilla_reclasificado']);
    expect(JSON.stringify(eventos)).toContain('"montoCentavos":1100');
  });

  it('con ese mes cerrado va al primer día abierto, y sin nada pendiente no publica nada', async () => {
    expect((await devolver([cargo], '2026-06-01')).auxiliar[0]).toMatchObject({ fecha: '2026-06-01' });
    expect((await devolver([])).eventos).toEqual([]);
  });
});
