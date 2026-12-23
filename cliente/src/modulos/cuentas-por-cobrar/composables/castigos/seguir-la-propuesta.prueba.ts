import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiCastigos } from '../../servicios/castigos.api';
import type { PropuestaDeCastigo } from '../../servicios/tipos-de-castigos';
import { FECHA_FUTURA, SIN_REVISAR_EL_REGIMEN } from './edicion-de-castigo';
import { ESPERA_SIN_CAMBIOS_MS } from './seguir-la-propuesta';
import { usarCastigar } from './usar-castigar';

const de = (avisoDeIsr: string, fechaMinima = '2025-01-01'): PropuestaDeCastigo => ({
  cargoId: 'c1',
  documento: 'A-1',
  clienteNombre: 'Ana',
  saldo: '100.00',
  fechaMinima,
  motivoDeFechaMinima: `No antes del ${fechaMinima}.`,
  avisos: ['Fijo'],
  avisoDeIsr,
});

const pausa = () => vi.advanceTimersByTimeAsync(ESPERA_SIN_CAMBIOS_MS);

async function abierta() {
  const proponer = vi.spyOn(apiCastigos, 'proponer').mockResolvedValue(de('De hoy'));
  const castigar = usarCastigar(async () => undefined);
  await castigar.abrirPara('c1');
  await pausa();
  expect(proponer).toHaveBeenCalledTimes(1);
  return { castigar, proponer };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('el aviso de ISR de la ventana «Castigar»', () => {
  it('cambia solo con la fecha, sin tocar el monto, y mientras tanto no se puede confirmar', async () => {
    const { castigar, proponer } = await abierta();
    proponer.mockResolvedValue(de('De diciembre'));
    const registrar = vi.spyOn(apiCastigos, 'registrar');

    castigar.edicion.value.fecha = '2025-12-31';
    await vi.advanceTimersByTimeAsync(0);
    expect(castigar.avisos.value).toEqual(['Fijo']);
    expect(castigar.revisando.value).toBe(true);
    await castigar.guardar();
    expect(registrar).not.toHaveBeenCalled();
    await pausa();

    expect(proponer).toHaveBeenLastCalledWith('c1', { monto: '100.00', fecha: '2025-12-31' });
    expect(castigar.avisos.value).toEqual(['Fijo', 'De diciembre']);
    expect(castigar.revisando.value).toBe(false);
  });

  it('si la consulta falla lo dice, no deja el de otra fecha y sí se puede castigar', async () => {
    const { castigar, proponer } = await abierta();
    proponer.mockRejectedValue(new Error('sin red'));

    castigar.edicion.value.fecha = '2024-06-01';
    await pausa();

    expect(castigar.avisos.value).toEqual(['Fijo', SIN_REVISAR_EL_REGIMEN]);
    expect(castigar.revisando.value).toBe(false);
    expect(castigar.errorDeLaFecha.value).toBeUndefined();
  });

  it('vale la última respuesta aunque lleguen en desorden', async () => {
    const { castigar, proponer } = await abierta();
    let responderPrimera: (valor: PropuestaDeCastigo) => void = () => undefined;
    proponer.mockReturnValueOnce(new Promise((resolver) => (responderPrimera = resolver)));
    proponer.mockResolvedValueOnce(de('De la segunda'));

    castigar.edicion.value.fecha = '2025-11-30';
    await pausa();
    castigar.edicion.value.fecha = '2025-12-31';
    await pausa();
    responderPrimera(de('De la primera'));
    await vi.advanceTimersByTimeAsync(0);

    expect(castigar.avisos.value).toEqual(['Fijo', 'De la segunda']);
  });

  it('con una fecha futura marca el error y no pide nada; anterior a la mínima, muestra el motivo', async () => {
    const { castigar, proponer } = await abierta();

    castigar.edicion.value.fecha = '2999-01-01';
    await pausa();
    expect(castigar.errorDeLaFecha.value).toBe(FECHA_FUTURA);
    expect(castigar.avisos.value).toEqual(['Fijo']);
    expect(proponer).toHaveBeenCalledTimes(1);

    proponer.mockResolvedValue(de('Otro', '2025-06-01'));
    castigar.edicion.value.fecha = '2025-05-01';
    await pausa();
    expect(castigar.errorDeLaFecha.value).toBe('No antes del 2025-06-01.');
    expect(castigar.avisos.value).toEqual(['Fijo']);
  });

  it('al vaciar la fecha vuelve el aviso de hoy', async () => {
    const { castigar, proponer } = await abierta();
    proponer.mockResolvedValueOnce(de('De diciembre')).mockResolvedValue(de('De hoy'));
    castigar.edicion.value.fecha = '2025-12-31';
    await pausa();

    castigar.edicion.value.fecha = '';
    await pausa();

    expect(castigar.avisos.value).toEqual(['Fijo', 'De hoy']);
  });
});
