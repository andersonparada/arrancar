import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Conteo } from '../../servicios/conteos.api';
import {
  avisoDeLaBodegaEnConteo,
  detallesDeLaFichaDeConteo,
  detallesDeLaTarjetaDeConteo,
  mensajeDeCierre,
  OPCIONES_DE_ESTADO_DE_CONTEO,
  tituloDeConteo,
} from './detalles-de-conteo';

const conteo = {
  numero: 3,
  fecha: '2026-11-20',
  bodegaNombre: 'Bodega central',
  categoriaNombre: null,
  congeladoEn: '2026-11-20T10:00:00.000Z',
  bloqueaLaBodega: true,
  estado: 'en_curso',
  participantes: null,
  observaciones: null,
  cerradoEn: null,
  motivoDeAnulacion: null,
  ajusteNumero: null,
  resumen: { esperados: 10, contados: 4, pendientes: 6, conDiferencia: 0 },
} as unknown as Conteo;

describe('detalles del conteo', () => {
  beforeEach(() => setActivePinia(createPinia()));
  it('titula con el número', () => {
    expect(tituloDeConteo(conteo)).toBe('Inventario físico n.º 3');
  });
  it('la tarjeta dice cómo va el avance y que es de toda la bodega', () => {
    const detalles = detallesDeLaTarjetaDeConteo(conteo);
    expect(detalles.find((d) => d.etiqueta === 'Avance')?.valor).toBe('4 de 10 contadas');
    expect(detalles.find((d) => d.etiqueta === 'Categoría')?.valor).toBe('Toda la bodega');
  });
  it('un conteo anulado no muestra avance', () => {
    const detalles = detallesDeLaTarjetaDeConteo({ ...conteo, estado: 'anulado' });
    expect(detalles.some((d) => d.etiqueta === 'Avance')).toBe(false);
  });
  it('la ficha agrega solo lo que tiene', () => {
    const cerrado = { ...conteo, estado: 'cerrado', participantes: 'Ana', ajusteNumero: 7 } as Conteo;
    const etiquetas = detallesDeLaFichaDeConteo(cerrado).map((d) => d.etiqueta);
    expect(etiquetas).toContain('Participantes');
    expect(etiquetas).toContain('Ajuste por aprobar');
    expect(etiquetas).not.toContain('Observaciones');
  });
  it('el aviso de la bodega depende de lo pactado al abrir', () => {
    expect(avisoDeLaBodegaEnConteo(conteo)).toContain('no admite');
    expect(avisoDeLaBodegaEnConteo({ bloqueaLaBodega: false })).toContain('sigue en movimiento');
  });
  it('el filtro de estado empieza en «todos»', () => {
    expect(OPCIONES_DE_ESTADO_DE_CONTEO[0]).toEqual({ valor: null, texto: 'Todos los estados' });
    expect(OPCIONES_DE_ESTADO_DE_CONTEO).toHaveLength(4);
  });
  it('al cerrar dice dónde quedó el ajuste, o que no hubo diferencias', () => {
    expect(mensajeDeCierre({ ajusteNumero: null })).toContain('no hubo diferencias');
    expect(mensajeDeCierre({ ajusteNumero: 7 })).toContain('ajuste 7, por aprobar');
  });
});
