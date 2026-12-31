import { describe, expect, it } from 'vitest';
import type { SolicitudDelDocumento } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { atascoDeLaAnulacion } from './atasco-de-la-anulacion.js';

const de = (cambios: Partial<SolicitudDelDocumento>) =>
  atascoDeLaAnulacion({
    ...{
      solicitudId: 's1',
      conexionId: 'c1',
      estado: 'pendiente',
      motivoDeRevision: null,
      motivoDeRechazo: null,
      motivoDeLaSat: null,
    },
    ...{ errorDeEntrega: null, serie: null, numero: null, autorizacion: null, esDePractica: true },
    ...{ conexionDetenida: false, tienePdf: false, tieneXml: false, atendida: false },
    ...cambios,
  });

describe('por qué no avanza una anulación pedida', () => {
  it('si va en camino o nunca se pidió, nada que decir', () => {
    expect(atascoDeLaAnulacion(null)).toBeNull();
    expect(de({})).toBeNull();
    expect(de({ estado: 'certificada' })).toBeNull();
  });

  it('en revisión o con la conexión detenida, todavía no está anulada', () => {
    expect(de({ estado: 'en_revision' })).toMatchObject({ anuladaEnLaSat: false });
    expect(de({ estado: 'en_revision' })!.explicacion).toContain('resuelve las facturas');
    expect(de({ conexionDetenida: true })!.explicacion).toContain('detenida');
  });

  it('confirmada sin poder registrarla: la SAT ya la anuló', () => {
    const atasco = de({ estado: 'certificada', errorDeEntrega: 'El mes ya se declaró.' });
    expect(atasco).toMatchObject({ anuladaEnLaSat: true });
    expect(atasco!.explicacion).toContain('El mes ya se declaró.');
  });
});
