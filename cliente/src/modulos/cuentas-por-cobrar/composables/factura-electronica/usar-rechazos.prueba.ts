import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFacturaElectronica } from '../../servicios/factura-electronica.api';
import { usarRechazos } from './usar-rechazos';

describe('lo rechazado que ya atendió otra persona', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('«Entendido» vuelve a leer la venta aunque el servidor diga que no', async () => {
    vi.spyOn(apiFacturaElectronica, 'entenderAnulacion').mockRejectedValue(new Error('Vuelva a cargar la venta.'));
    const alCambiar = vi.fn(async () => {});

    await usarRechazos('v1', alCambiar).entender();

    expect(alCambiar).toHaveBeenCalled();
  });

  it('«No la voy a repetir» también', async () => {
    vi.spyOn(apiFacturaElectronica, 'descartarDevolucion').mockRejectedValue(new Error('Vuelva a cargar la venta.'));
    const alCambiar = vi.fn(async () => {});
    const { descarte } = usarRechazos('v1', alCambiar);
    descarte.abrir();
    descarte.edicion.value = { motivo: 'El cliente ya no la quiere', mercaderiaEnBodega: 'si' };

    await descarte.guardar();

    expect(alCambiar).toHaveBeenCalled();
  });
});
