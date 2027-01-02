import { describe, expect, it, vi } from 'vitest';
import type { VentasPorLigar } from '../utilidades/ventas-anotadas';
import { usarPreguntaDeVenta } from './usar-pregunta-de-venta';

const delDia = {
  ...{ dia: '2027-01-01', cuantas: 1, totalCentavos: 11200 },
  ...{ sinMarcar: 0, noEntran: 0, limiteCentavos: 20000, deOtraCaja: 0 },
};
const halladas: VentasPorLigar = { ventas: [], enOtraCaja: 0, delDia };
const factura = { totalCentavos: 11200, fecha: '2027-01-01' };

function preparar() {
  const responder = vi.fn(async () => {});
  return { responder, pregunta: usarPreguntaDeVenta({ buscar: async () => halladas, responder }) };
}

describe('contestar que es otra venta', () => {
  it('desde la pregunta que salió al registrar, registra con esa respuesta', async () => {
    const { pregunta, responder } = preparar();
    pregunta.preguntar(halladas, factura);

    await pregunta.no();

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true }, false);
    expect(pregunta.abierta.value).toBeNull();
  });

  it('abierta desde el aviso solo se cierra: nadie ha pedido registrar', async () => {
    const { pregunta, responder } = preparar();
    await pregunta.elegir(factura);

    await pregunta.no();

    expect(responder).not.toHaveBeenCalled();
    expect(pregunta.abierta.value).toBeNull();
  });

  it('tras «elegir otras» sigue siendo la pregunta del registro', async () => {
    const { pregunta, responder } = preparar();
    pregunta.preguntar(halladas, factura);
    await pregunta.elegirOtras();

    await pregunta.no();

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true }, false);
  });
});

const venta = (ventaId: string, condicion: 'contado' | 'fiada') => ({
  ...{ ventaId, numero: ventaId, fecha: '2027-01-01', totalCentavos: 5600, condicion },
  motivo: null,
});
const dos: VentasPorLigar = { ventas: [venta('a', 'contado'), venta('b', 'fiada')], enOtraCaja: 0, delDia: null };

describe('elegir varias ventas', () => {
  it('marcar fiadas y de contado lo dice y no deja ligar', async () => {
    const responder = vi.fn(async () => {});
    const pregunta = usarPreguntaDeVenta({ buscar: async () => dos, responder });
    await pregunta.elegir(factura);

    pregunta.marcar('a');
    pregunta.marcar('b');
    await pregunta.si();

    expect(pregunta.falta.value).toContain('fiadas y de contado');
    expect(responder).not.toHaveBeenCalled();
  });

  it('abierta desde el aviso lo dice al responder, y sin confirmar la ventana sigue abierta', async () => {
    const responder = vi.fn(async () => false);
    const pregunta = usarPreguntaDeVenta({ buscar: async () => dos, responder });
    await pregunta.elegir({ ...factura, totalCentavos: 5600 });

    pregunta.marcar('a');
    await pregunta.si();

    expect(responder).toHaveBeenCalledWith({ ventasAnotadas: ['a'] }, true);
    expect(pregunta.abierta.value).not.toBeNull();
  });

  it('si la búsqueda falla desde el aviso, el error queda a la vista hasta el siguiente intento', async () => {
    const buscar = vi.fn(async () => dos).mockRejectedValueOnce(new Error('Sin conexión.'));
    const pregunta = usarPreguntaDeVenta({ buscar, responder: async () => {} });

    await pregunta.elegir(factura);
    expect(pregunta.error.value).toBe('Sin conexión.');
    await pregunta.elegir(factura);

    expect(pregunta.error.value).toBeNull();
  });
});

const pequena = (ventaId: string, totalCentavos: number, marcada = true) => ({
  ...{ ventaId, numero: ventaId, cajaId: 'c', caja: 'Caja 1', localidadId: null },
  ...{ totalCentavos, marcada },
});
const delUno: VentasPorLigar = {
  ...halladas,
  delDia: { ...delDia, cuantas: 2, ventas: [pequena('a', 2000), pequena('b', 3000), pequena('c', 100, false)] },
};

describe('la factura de las ventas del día', () => {
  async function abrir(totalCentavos: number) {
    const responder = vi.fn(async () => {});
    const buscar = vi.fn(async () => delUno);
    const pregunta = usarPreguntaDeVenta({ buscar, responder });
    pregunta.preguntar(delUno, { totalCentavos, fecha: '2027-01-01' });
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));
    return { pregunta, responder, buscar };
  }

  it('pide las ventas del día y, si cuadra, un «sí» manda las marcadas', async () => {
    const { pregunta, responder, buscar } = await abrir(5000);

    expect(buscar).toHaveBeenCalledWith('2027-01-01');
    expect(pregunta.abierta.value?.paso).toBe('dia');
    expect(pregunta.delDia.cuadra.value).toBe(true);
    await pregunta.siDelDia();

    expect(responder).toHaveBeenCalledWith({ ventasAnotadas: ['a', 'b'], facturaDelDia: true }, false);
  });

  it('si no cuadra, no registra sin elegir y escribir el motivo', async () => {
    const { pregunta, responder } = await abrir(5500);

    await pregunta.siDelDia();
    expect(responder).not.toHaveBeenCalled();
    pregunta.elegirDelDia();
    pregunta.delDia.motivo.value = 'Faltó anotar una';
    await pregunta.siDelDia();

    expect(responder).toHaveBeenCalledWith(
      { ventasAnotadas: ['a', 'b'], facturaDelDia: true, motivoDeLaFacturaDelDia: 'Faltó anotar una' },
      false,
    );
  });

  it('con una venta suelta de ese total no elige ninguna, y escogerla contesta como siempre', async () => {
    const suelta = { ...venta('z', 'contado'), totalCentavos: 5000 };
    const conSuelta = { ...delUno, ventas: [suelta] };
    const responder = vi.fn(async () => {});
    const pregunta = usarPreguntaDeVenta({ buscar: async () => delUno, responder });
    pregunta.preguntar(conSuelta, { totalCentavos: 5000, fecha: '2027-01-01' });
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));

    expect(pregunta.delDia.eleccion.value).toBe('');
    pregunta.opcionDelDia('venta:z');
    await pregunta.si();

    expect(responder).toHaveBeenCalledWith({ ventasAnotadas: ['z'] }, false);
  });

  it('si al abrir ya no quedan ventas del día, hace la pregunta de siempre con la suelta', async () => {
    const vacio: VentasPorLigar = { ...halladas, delDia: { ...delDia, cuantas: 0, ventas: [] } };
    const pregunta = usarPreguntaDeVenta({ buscar: async () => vacio, responder: async () => {} });
    const suelta = { ...venta('z', 'contado'), totalCentavos: 6000 };

    pregunta.preguntar({ ...delUno, ventas: [suelta] }, { totalCentavos: 6000, fecha: '2027-01-01' });

    await vi.waitFor(() => expect(pregunta.abierta.value?.paso).toBe('pregunta'));
    expect(pregunta.ids.value).toEqual(['z']);
  });
});

const deOtroDia: VentasPorLigar = {
  ...halladas,
  delDia: { ...delDia, dia: '2026-12-31', ventas: [pequena('d', 700)] },
};

describe('elegir, cambiar y volver', () => {
  async function elegir() {
    const responder = vi.fn(async () => {});
    const buscar = vi.fn(async (dia?: string) => (dia === '2026-12-31' ? deOtroDia : delUno));
    const pregunta = usarPreguntaDeVenta({ buscar, responder });
    pregunta.preguntar(delUno, { totalCentavos: 5000, fecha: '2027-01-01' });
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));
    pregunta.elegirDelDia();
    return { pregunta, responder, buscar };
  }

  it('el «sí» vuelve a mandar las ventas que describe la pregunta', async () => {
    const { pregunta, responder } = await elegir();
    pregunta.delDia.marcar('b');
    pregunta.delDia.marcar('c');
    pregunta.delDia.motivo.value = 'Faltó anotar una';

    pregunta.volverAlDia();
    await pregunta.siDelDia();

    expect(pregunta.delDia.motivo.value).toBe('');
    expect(responder).toHaveBeenCalledWith({ ventasAnotadas: ['a', 'b'], facturaDelDia: true }, false);
  });

  it('las ventas de otro día que se sumaron no quedan en la pregunta', async () => {
    const { pregunta } = await elegir();
    await pregunta.delDia.cargar('2026-12-31', true);
    expect(pregunta.delDia.ids.value).toEqual(['a', 'b', 'd']);

    pregunta.volverAlDia();

    expect(pregunta.delDia.grupo.value?.ids).toEqual(['a', 'b']);
    expect(pregunta.delDia.ids.value).toEqual(['a', 'b']);
    expect(pregunta.delDia.cuadra.value).toBe(true);
  });

  it('lo que llega después de volver se descarta', async () => {
    const { pregunta } = await elegir();

    const enCamino = pregunta.delDia.cargar('2026-12-31', true);
    pregunta.volverAlDia();
    await enCamino;

    expect(pregunta.delDia.ids.value).toEqual(['a', 'b']);
    expect(pregunta.delDia.cargando.value).toBe(false);
  });

  it('si falla la carga al cambiar de día no quedan las del día anterior ni el «sí»', async () => {
    const { pregunta, responder, buscar } = await elegir();
    pregunta.volverAlDia();
    buscar.mockRejectedValueOnce(new Error('Sin conexión.'));

    pregunta.delDia.cambiarDia('2026-12-31');
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));
    await pregunta.siDelDia();

    expect(pregunta.delDia.fallo.value).toBe('No se pudieron cargar las ventas.');
    expect(pregunta.delDia.grupos.value).toEqual([]);
    expect(pregunta.delDia.resumen.value).toBeNull();
    expect(responder).not.toHaveBeenCalled();
  });

  it('«Intentar de nuevo» vuelve a pedir el mismo día, sumándolo si se estaba sumando', async () => {
    const { pregunta, buscar } = await elegir();
    buscar.mockRejectedValueOnce(new Error('Sin conexión.'));
    await pregunta.delDia.cargar('2026-12-31', true);
    expect(pregunta.delDia.fallo.value).toBe('No se pudieron cargar las ventas.');

    await pregunta.delDia.reintentar();

    expect(pregunta.delDia.fallo.value).toBeNull();
    expect(pregunta.delDia.ids.value).toEqual(['a', 'b', 'd']);
  });
});

describe('sumar otro día', () => {
  const de = (ventaId: string, localidadId: string) => ({ ...pequena(ventaId, 1000), localidadId });
  const uno: VentasPorLigar = {
    ...halladas,
    delDia: { ...delDia, dia: '2027-01-02', cuantas: 1, ventas: [de('a', 'aqui')] },
  };
  const otro: VentasPorLigar = {
    ...halladas,
    delDia: { ...delDia, dia: '2027-01-01', noEntran: 1, deOtraCaja: 2, ventas: [de('d', 'aqui'), de('e', 'alla')] },
  };

  async function sumar() {
    const buscar = vi.fn(async (dia?: string) => (dia === '2027-01-01' ? otro : uno));
    const pregunta = usarPreguntaDeVenta({ buscar, responder: async () => {} });
    pregunta.preguntar(uno, { totalCentavos: 3000, fecha: '2027-01-02' });
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));
    pregunta.elegirDelDia();
    await pregunta.delDia.cargar('2027-01-01', true);
    return pregunta.delDia;
  }

  it('marca solo las del establecimiento escogido y junta los avisos de ese día', async () => {
    const dia = await sumar();

    expect(dia.ids.value).toEqual(['a', 'd']);
    expect(dia.deTodos.value).toMatchObject({ noEntran: 1, deOtraCaja: 2 });
  });

  it('con ventas de ese día en cajas que no se ven no deja registrar con diferencia', async () => {
    const dia = await sumar();
    dia.motivo.value = 'Faltó anotar una';

    expect(dia.falta.value).toContain('que las vea');
  });
});

describe('el día que la pregunta propone sola', () => {
  it('se recuerda hasta que se escoge otro a mano', async () => {
    const pregunta = usarPreguntaDeVenta({ buscar: async () => deOtroDia, responder: async () => {} });
    pregunta.preguntar(
      { ...deOtroDia, delDia: { ...deOtroDia.delDia!, cuantas: 1 } },
      {
        totalCentavos: 700,
        fecha: '2027-01-01',
      },
    );
    await vi.waitFor(() => expect(pregunta.delDia.cargando.value).toBe(false));
    expect(pregunta.delDia.propuesto.value).toBe('2026-12-31');

    pregunta.delDia.cambiarDia('2026-12-30');

    expect(pregunta.delDia.propuesto.value).toBeNull();
  });
});

describe('el rechazo que manda a abrir una venta', () => {
  it('guarda la venta para el enlace y la olvida al volver a preguntar', async () => {
    const rechazo = Object.assign(new Error('Sin concepto.'), { detalles: { ventaId: 'v1' } });
    const pregunta = usarPreguntaDeVenta({ buscar: async () => halladas, responder: () => Promise.reject(rechazo) });
    pregunta.preguntar(halladas, factura);

    await pregunta.no();

    expect(pregunta.ventaPorAbrir.value).toBe('v1');
    pregunta.preguntar(halladas, factura);
    expect(pregunta.ventaPorAbrir.value).toBeNull();
  });
});
