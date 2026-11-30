import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiContratos } from '../../servicios/contratos.api';
import { usarDocumentoDeContrato } from './usar-documento-de-contrato';

const pdf = new File(['x'], 'contrato.pdf', { type: 'application/pdf' });

describe('usarDocumentoDeContrato', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('apunta a la ruta del documento del contrato', () => {
    const documento = usarDocumentoDeContrato('c1', vi.fn());
    expect(documento.direccion).toBe('/api/parcelas/contratos/c1/documento');
  });

  it('sube el archivo del contrato y vuelve a leer la ficha', async () => {
    const subir = vi.spyOn(apiContratos, 'subirDocumento').mockResolvedValue({} as never);
    const recargar = vi.fn().mockResolvedValue(undefined);
    const documento = usarDocumentoDeContrato('c1', recargar);
    await documento.subir(pdf);
    expect(subir).toHaveBeenCalledWith('c1', pdf);
    expect(recargar).toHaveBeenCalledOnce();
    expect(documento.enviando.value).toBe(false);
  });
});
