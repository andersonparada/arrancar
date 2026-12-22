import { describe, expect, it } from 'vitest';
import { UsoDelKardexEnMemoria } from '../../../pruebas/dobles-de-uso-del-kardex.js';
import type { ArticuloDto, SolicitudDeArticulo } from '../../dto/articulo.dto.js';
import { exigirCambioPermitido } from './guardias-de-actualizacion.js';

const comunes = { unidadBaseId: 'u', manejaLotes: false, activo: true };
const anterior = { ...comunes, id: 'a', tipoDeInventario: 'mercaderia' } as ArticuloDto;
const solicitud = { ...comunes, tipoDeInventario: 'suministros' } as SolicitudDeArticulo;

const reclasificar = (opciones: { llevaContabilidad: boolean; conExistencias: boolean }) => {
  const uso = new UsoDelKardexEnMemoria();
  if (opciones.conExistencias) uso.articulosConExistencias.add('a');
  return exigirCambioPermitido(uso, { anterior, solicitud, llevaContabilidad: opciones.llevaContabilidad });
};

describe('cambiar el tipo de inventario', () => {
  it('con Contabilidad y existencias no se cambia', async () => {
    await expect(reclasificar({ llevaContabilidad: true, conExistencias: true })).rejects.toMatchObject({
      codigo: 'tipo_de_inventario_fijo',
    });
  });

  it('sin Contabilidad, o sin existencias, sí', async () => {
    await expect(reclasificar({ llevaContabilidad: false, conExistencias: true })).resolves.toBeUndefined();
    await expect(reclasificar({ llevaContabilidad: true, conExistencias: false })).resolves.toBeUndefined();
  });
});
