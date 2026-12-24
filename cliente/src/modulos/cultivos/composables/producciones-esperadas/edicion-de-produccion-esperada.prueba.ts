import { describe, expect, it } from 'vitest';
import type { ProduccionEsperada } from '../../servicios/producciones-esperadas.api';
import type { ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import {
  ayudaDeFila,
  ayudaDeProduccionEsperada,
  coproductosDelCiclo,
  datosDeProducciones,
  faltaParaGuardar,
  filasDeProduccion,
  hayCambios,
} from './edicion-de-produccion-esperada';

const producto = (cambios: Partial<ProductoDeCultivo>): ProductoDeCultivo => ({
  id: 'p',
  articuloId: 'a',
  articuloNombre: 'Frijol',
  unidadBaseNombre: 'quintal',
  destinoId: null,
  destinoNombre: null,
  papel: 'coproducto',
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: false,
  mermaNormalPct: null,
  ...cambios,
});

const guardada = (articuloId: string, cantidad: string, articuloNombre = 'Frijol'): ProduccionEsperada => ({
  id: `g-${articuloId}`,
  articuloId,
  articuloNombre,
  unidadBaseNombre: 'quintal',
  cantidad,
});

describe('coproductosDelCiclo', () => {
  it('solo los coproductos que no cuentan en la producción, del destino del ciclo o de ninguno', () => {
    const lista = [
      producto({ articuloId: 'a1' }),
      producto({ articuloId: 'a2', papel: 'principal', cuentaEnProduccion: true }),
      producto({ articuloId: 'a3', cuentaEnProduccion: true }),
      producto({ articuloId: 'a4', destinoId: 'semilla' }),
      producto({ articuloId: 'a5', destinoId: 'venta' }),
    ];
    expect(coproductosDelCiclo(lista, 'venta').map(({ articuloId }) => articuloId)).toEqual(['a1', 'a5']);
  });
});

describe('filasDeProduccion', () => {
  it('trae lo guardado sin ceros de más y deja vacío lo no anotado, por nombre', () => {
    const filas = filasDeProduccion(
      [
        producto({ articuloId: 'a1', articuloNombre: 'Frijol' }),
        producto({ articuloId: 'a2', articuloNombre: 'Ayote' }),
      ],
      [guardada('a1', '20.0000')],
    );
    expect(filas).toEqual([
      { articuloId: 'a2', nombre: 'Ayote', unidad: 'quintal', cantidad: '' },
      { articuloId: 'a1', nombre: 'Frijol', unidad: 'quintal', cantidad: '20' },
    ]);
  });

  it('muestra lo guardado de un artículo que ya no es coproducto, para poder quitarlo', () => {
    const filas = filasDeProduccion([], [guardada('a9', '5.0000', 'Chilacayote')]);
    expect(filas).toEqual([{ articuloId: 'a9', nombre: 'Chilacayote', unidad: 'quintal', cantidad: '5' }]);
  });
});

describe('datosDeProducciones y faltaParaGuardar', () => {
  const filas = [
    { articuloId: 'a1', nombre: 'Frijol', unidad: 'quintal', cantidad: '20.5' },
    { articuloId: 'a2', nombre: 'Ayote', unidad: 'quintal', cantidad: '  ' },
  ];

  it('manda solo las filas con cantidad, con punto decimal', () => {
    expect(datosDeProducciones(filas)).toEqual([{ articuloId: 'a1', cantidad: '20.5' }]);
  });

  it('acepta cantidades vacías y rechaza cero, texto o más de cuatro decimales', () => {
    expect(faltaParaGuardar(filas)).toBeNull();
    expect(faltaParaGuardar([{ ...filas[0]!, cantidad: '0' }])).toMatch(/Frijol/);
    expect(faltaParaGuardar([{ ...filas[0]!, cantidad: 'mucho' }])).toMatch(/mayor que cero/);
    expect(faltaParaGuardar([{ ...filas[0]!, cantidad: '1.12345' }])).toMatch(/cuatro decimales/);
  });
});

describe('hayCambios', () => {
  it('compara por valor, no por texto', () => {
    const filas = [{ articuloId: 'a1', nombre: 'Frijol', unidad: 'quintal', cantidad: '20' }];
    expect(hayCambios(filas, [guardada('a1', '20.0000')])).toBe(false);
    expect(hayCambios(filas, [guardada('a1', '25.0000')])).toBe(true);
    expect(hayCambios([], [guardada('a1', '20.0000')])).toBe(true);
  });
});

describe('ayudaDeProduccionEsperada', () => {
  it('pide el total del ciclo en la unidad del artículo, nunca un rendimiento por manzana', () => {
    for (const valor of ['avisar', 'bloquear', 'ignorar']) {
      const ayuda = ayudaDeProduccionEsperada(valor);
      expect(ayuda).toContain('total que espera cosechar');
      expect(ayuda).toContain('en todo el ciclo');
      expect(ayuda).toContain('en el estado en que se vende');
      expect(ayuda).not.toMatch(/por manzana|estimado/i);
    }
  });

  it('con bloquear agrega que la empresa lo exige', () => {
    expect(ayudaDeProduccionEsperada('bloquear')).toContain('Su empresa lo exige para cosechar.');
    expect(ayudaDeProduccionEsperada('avisar')).not.toContain('exige');
  });

  it('cada campo dice la unidad del artículo', () => {
    expect(ayudaDeFila({ unidad: 'caja' })).toContain('en caja');
  });
});
