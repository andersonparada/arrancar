import { reactive, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import type { ReporteDeTiposDeCambio } from '../../servicios/tipos-de-cambio.api';
import type { Moneda } from '@/modulos/core/servicios/monedas.api';
import { cargadorDelReporte, monedaElegida, type EstadoDelReporte } from './usar-reporte-de-tipos';

const reporteDe = (moneda: string): ReporteDeTiposDeCambio => ({
  moneda,
  desde: '',
  hasta: '',
  fuente: 'x',
  filas: [],
});
const estadoNuevo = (): EstadoDelReporte => ({ reporte: ref(null), cargando: ref(false), errorDeConsulta: ref('') });
const filtrosDe = (moneda: string, desde = '2026-11-01') => reactive({ moneda, desde, hasta: '2026-11-20' });

describe('cargadorDelReporte', () => {
  it('carga el reporte', async () => {
    const estado = estadoNuevo();
    await cargadorDelReporte(filtrosDe('USD'), estado, async (f) => reporteDe(f.moneda))();
    expect(estado.reporte.value?.moneda).toBe('USD');
    expect(estado.cargando.value).toBe(false);
  });

  it('si la consulta falla borra el reporte anterior y muestra el error', async () => {
    const estado = estadoNuevo();
    estado.reporte.value = reporteDe('USD');
    await cargadorDelReporte(filtrosDe('EUR'), estado, () => Promise.reject(new Error('Sin conexión')))();
    expect(estado.reporte.value).toBeNull();
    expect(estado.errorDeConsulta.value).toBe('Sin conexión');
  });

  it('si el filtro no sirve borra el reporte anterior y no pide nada', async () => {
    const estado = estadoNuevo();
    estado.reporte.value = reporteDe('USD');
    let pedidos = 0;
    const pedir = async () => (pedidos++, reporteDe('X'));
    await cargadorDelReporte(filtrosDe('USD', '2024-01-01'), estado, pedir)();
    expect(estado.reporte.value).toBeNull();
    expect(pedidos).toBe(0);
  });

  it('descarta el error de una consulta que ya quedó vieja', async () => {
    const estado = estadoNuevo();
    let fallar: (e: Error) => void = () => undefined;
    const lenta = new Promise<ReporteDeTiposDeCambio>((_, rechazar) => (fallar = rechazar));
    let pedidos = 0;
    const cargar = cargadorDelReporte(filtrosDe('USD'), estado, () =>
      ++pedidos === 1 ? lenta : Promise.resolve(reporteDe('EUR')),
    );
    const primera = cargar();
    await cargar();
    fallar(new Error('tarde'));
    await primera;
    expect(estado.errorDeConsulta.value).toBe('');
    expect(estado.reporte.value?.moneda).toBe('EUR');
  });
});

describe('monedaElegida', () => {
  const lista = [{ codigo: 'EUR' }, { codigo: 'USD' }] as Moneda[];
  it('conserva la elegida si sigue ofrecida', () => expect(monedaElegida('EUR', lista)).toBe('EUR'));
  it('usa la inicial si está vacía o ya no se ofrece', () => {
    expect(monedaElegida('', lista)).toBe('USD');
    expect(monedaElegida('MXN', lista)).toBe('USD');
  });
});
