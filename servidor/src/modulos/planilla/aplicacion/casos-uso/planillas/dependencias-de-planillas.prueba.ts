import { describe, expect, it } from 'vitest';
import { OriginalDeLaComplementariaNoVigente } from '../../../dominio/errores-de-planilla.js';
import type { Planilla, PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';
import { exigirOriginalVigente } from './dependencias-de-planillas.js';

const propiedades = (cambios: Partial<PropiedadesDePlanilla>) => cambios as PropiedadesDePlanilla;
const repositorioCon = (estadoDeLaOriginal: string) =>
  ({
    buscar: async () => ({ instantanea: () => ({ estado: estadoDeLaOriginal }) }) as unknown as Planilla,
  }) as unknown as RepositorioDePlanillas;
const complementaria = propiedades({ tipo: 'complementaria', complementaA: '00000000-0000-4000-8000-000000000001' });

describe('la original de una complementaria', () => {
  it('con la original aprobada o pagada deja seguir', async () => {
    await expect(exigirOriginalVigente(repositorioCon('aprobada'), complementaria)).resolves.toBeUndefined();
    await expect(exigirOriginalVigente(repositorioCon('pagada'), complementaria)).resolves.toBeUndefined();
  });

  it('con la original anulada rechaza calcular o aprobar', async () => {
    await expect(exigirOriginalVigente(repositorioCon('anulada'), complementaria)).rejects.toBeInstanceOf(
      OriginalDeLaComplementariaNoVigente,
    );
  });

  it('una ordinaria no mira a nadie', async () => {
    await expect(
      exigirOriginalVigente(repositorioCon('anulada'), propiedades({ tipo: 'ordinaria', complementaA: null })),
    ).resolves.toBeUndefined();
  });
});
