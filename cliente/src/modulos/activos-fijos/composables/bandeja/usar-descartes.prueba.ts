import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiBandeja, type Descartadas, type LineaDescartada } from '../../servicios/bandeja.api';
import { usarDescartadas } from './usar-descartadas';

beforeEach(() => setActivePinia(createPinia()));

const linea = { lineaId: 'l1', numeroDeLinea: 2, documento: 'A-100', tipoDeDocumento: 'factura' } as LineaDescartada;
const VACIAS: Descartadas = { lineas: [], total: 0, pagina: 1, porPagina: 50, proveedores: [] };

describe('devolver una línea descartada', () => {
  const mensajes = async (avisosDelServidor: string[]) => {
    vi.spyOn(apiBandeja, 'devolver').mockResolvedValue({ lineaId: 'l1', avisos: avisosDelServidor });
    vi.spyOn(apiBandeja, 'listarDescartadas').mockResolvedValue(VACIAS);
    const avisos = usarAvisos();

    await usarDescartadas(ref(false), async () => {}).devolver(linea);

    return avisos.avisos.map((aviso) => aviso.mensaje);
  };

  it('muestra los avisos del servidor después del éxito', async () => {
    expect(await mensajes(['Se puede aplicar a un activo desde el 01/01/2027.'])).toEqual([
      'La línea 2 de Factura A-100 volvió a la bandeja.',
      'Se puede aplicar a un activo desde el 01/01/2027.',
    ]);
  });

  it('sin avisos solo dice que volvió', async () => {
    expect(await mensajes([])).toEqual(['La línea 2 de Factura A-100 volvió a la bandeja.']);
  });
});

describe('la pestaña de descartadas', () => {
  const esperar = () => new Promise((resolver) => setTimeout(resolver));

  it('no pide nada hasta abrirla y vuelve a la primera página al filtrar', async () => {
    const listar = vi.spyOn(apiBandeja, 'listarDescartadas').mockResolvedValue(VACIAS);
    const activa = ref(false);
    const descartadas = usarDescartadas(activa, async () => {});
    expect(listar).not.toHaveBeenCalled();

    activa.value = true;
    await nextTick();
    descartadas.filtros.desde = '2026-01-01';
    await esperar();

    expect(listar).toHaveBeenLastCalledWith({ desde: '2026-01-01', pagina: 1 });
  });

  it('con las fechas al revés no pide nada', async () => {
    const listar = vi.spyOn(apiBandeja, 'listarDescartadas').mockResolvedValue(VACIAS);
    const descartadas = usarDescartadas(ref(false), async () => {});

    Object.assign(descartadas.filtros, { desde: '2026-02-01', hasta: '2026-01-01' });
    await esperar();

    expect(listar).not.toHaveBeenCalled();
    expect(descartadas.errorDeFechas).toContain('anterior');
  });
});
