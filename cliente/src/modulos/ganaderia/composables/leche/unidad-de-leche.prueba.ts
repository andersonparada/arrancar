import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { datosDeControl, controlNuevo, controlParaCorregir } from './edicion-de-control';
import { datosDeOrdeno, entregaNueva, erroresDeOrdeno, ordenoNuevo, ordenoParaCorregir } from './edicion-de-ordeno';
import { resumenDeDestinos } from './textos-de-leche';
import { litrosEnUnidad, mostrarLeche, nombreDeUnidad, textoEnUnidad, unidadDeLecheValida } from './unidad-de-leche';
import type { Ordeno } from '../../servicios/leche.api';

beforeEach(() => setActivePinia(createPinia()));

const botella = unidadDeLecheValida('botella', 0.75);

describe('la unidad de la leche', () => {
  it('queda en litros si la configuración no pide botella o la botella no mide nada', () => {
    expect(unidadDeLecheValida('litro', 0.75).tipo).toBe('litro');
    expect(unidadDeLecheValida('botella', 0).tipo).toBe('litro');
    expect(unidadDeLecheValida(undefined, undefined).tipo).toBe('litro');
    expect(nombreDeUnidad(botella)).toBe('botellas');
  });

  it('muestra los litros guardados en botellas', () => {
    expect(litrosEnUnidad('75.00', botella)).toBe(100);
    expect(mostrarLeche('7.50', botella)).toContain('10.00');
    expect(mostrarLeche('7.50', botella)).toContain('botellas');
    expect(textoEnUnidad('7.50', botella)).toBe('10');
  });
});

describe('ordeño escrito en botellas', () => {
  const edicion = {
    ...ordenoNuevo('2026-12-01', 'manana'),
    litrosTotales: '100',
    litrosATerneros: '10',
    litrosDescartados: '2',
    entregas: [{ ...entregaNueva(), comprador: 'La planta', litros: '80' }],
  };

  it('manda al servidor litros: total, entregas y destinos convertidos, y la merma de la resta', () => {
    const datos = datosDeOrdeno(edicion, botella);
    expect(datos).toMatchObject({
      litrosTotales: '75.00',
      litrosEntregados: '60.00',
      litrosATerneros: '7.50',
      litrosDescartados: '1.50',
      litrosMerma: '6.00',
    });
    expect(datos?.entregas[0]?.litros).toBe('60.00');
  });

  it('sin unidad sigue mandando lo escrito como litros', () => {
    expect(datosDeOrdeno(edicion)?.litrosTotales).toBe('100.00');
  });

  it('dice la unidad en los errores', () => {
    const errores = erroresDeOrdeno({ ...edicion, litrosTotales: '' }, botella);
    expect(errores.litrosTotales).toContain('botellas');
    const pasados = erroresDeOrdeno({ ...edicion, litrosATerneros: '30' }, botella);
    expect(pasados.litrosTotales).toContain('botellas');
  });

  it('al corregir, muestra lo guardado en botellas', () => {
    const guardado: Ordeno = {
      id: 'o1',
      localidadId: 'f1',
      fecha: '2026-12-01',
      especie: 'bovino',
      turno: 'manana',
      hembrasOrdenadas: null,
      litrosTotales: '75.00',
      litrosEntregados: '60.00',
      litrosATerneros: '7.50',
      litrosConsumoInterno: '0.00',
      litrosDescartados: '1.50',
      litrosMerma: '6.00',
      observaciones: null,
      entregas: [{ id: 'e1', compradorId: null, comprador: 'La planta', litros: '60.00', referencia: null }],
    };
    const paraCorregir = ordenoParaCorregir(guardado, botella);
    expect(paraCorregir.litrosTotales).toBe('100');
    expect(paraCorregir.entregas[0]?.litros).toBe('80');
    expect(paraCorregir.litrosATerneros).toBe('10');
    expect(paraCorregir.litrosConsumoInterno).toBe('');
    expect(resumenDeDestinos(guardado, botella)).toContain('Terneros 10.00 botellas');
  });
});

describe('control lechero escrito en botellas', () => {
  it('manda litros y rechaza lo que pasa del tope en litros', () => {
    const control = { ...controlNuevo('2026-12-01'), litros: '4' };
    expect(datosDeControl(control, botella)?.litros).toBe('3.00');
    expect(datosDeControl({ ...control, litros: '20000' }, botella)).toBeNull();
  });

  it('al corregir, muestra lo guardado en botellas', () => {
    const corregido = controlParaCorregir(
      {
        id: 'c1',
        hembraId: 'h1',
        fecha: '2026-12-01',
        litros: '3.00',
        destino: 'venta',
        retiroForzado: false,
      } as never,
      botella,
    );
    expect(corregido.litros).toBe('4');
  });
});
