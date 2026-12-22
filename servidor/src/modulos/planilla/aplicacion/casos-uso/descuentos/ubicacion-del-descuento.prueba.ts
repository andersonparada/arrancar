import { describe, expect, it } from 'vitest';
import type { ConsultasDeDescuentos, RelacionAnteElEmbargo } from '../../puertos/puertos-de-descuentos.js';
import { ubicacionDelDescuento, ubicacionDelEmbargo } from './ubicacion-del-descuento.js';

const FICHA = { localidadId: 'l', grupoDePagoId: 'g' };

const consultas = (cambios: { ficha?: typeof FICHA | null; cubre?: boolean; relaciones?: RelacionAnteElEmbargo[] }) =>
  ({
    ubicacionDeLaFicha: async () => (cambios.ficha === undefined ? FICHA : cambios.ficha),
    tieneRelacionEn: async () => cambios.cubre ?? true,
    finiquitosAnteElEmbargo: async () => cambios.relaciones ?? [],
  }) as unknown as ConsultasDeDescuentos;

const orden = (fechaDeInicio: string) => ({
  trabajadorId: 't',
  fechaDeInicio,
  fechaDeNotificacion: fechaDeInicio,
  hoy: '2026-05-01',
  descuentoId: null,
});

describe('la ubicación de un descuento', () => {
  it('es la de la ficha, con una relación que cubra la fecha', async () => {
    const datos = { trabajadorId: 't', fecha: '2026-03-01' };

    expect(await ubicacionDelDescuento(consultas({}), datos)).toEqual(FICHA);
    await expect(ubicacionDelDescuento(consultas({ cubre: false }), datos)).rejects.toMatchObject({
      codigo: 'trabajador_sin_condicion_para_el_descuento',
    });
  });

  it('el embargo va a la ficha aunque ninguna relación cubra una fecha pasada', async () => {
    expect(await ubicacionDelEmbargo(consultas({ cubre: false }), orden('2026-03-01'))).toEqual(FICHA);
  });

  it('una ficha sin grupo, o que no se ve, se rechaza', async () => {
    await expect(ubicacionDelEmbargo(consultas({ ficha: null }), orden('2026-03-01'))).rejects.toMatchObject({
      codigo: 'trabajador_sin_condicion_para_el_descuento',
    });
  });

  it('rechaza la fecha futura sin relación y la orden posterior al pago sin relación vigente', async () => {
    await expect(ubicacionDelEmbargo(consultas({ cubre: false }), orden('2099-01-01'))).rejects.toMatchObject({
      codigo: 'embargo_con_fecha_futura',
    });
    const pagadas: RelacionAnteElEmbargo[] = [{ fechaDeFin: '2026-03-01', caso: 'pagado_con_orden_posterior' }];
    await expect(ubicacionDelEmbargo(consultas({ relaciones: pagadas }), orden('2026-04-01'))).rejects.toMatchObject({
      codigo: 'embargo_activo_en_terminacion',
    });
  });
});
