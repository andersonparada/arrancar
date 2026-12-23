import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  accionesDeLaRetencion,
  alternarId,
  cantidadDeFiltrosDeRetenciones,
  consultaDeRetenciones,
  delMismoGrupo,
  depurarSeleccion,
  detallesDeRetencion,
  filtrosDeRetencionesIniciales,
  motivoDeNoMarcar,
  periodoEnLetras,
  totalDeLaSeleccion,
} from './datos-de-retenciones';
import { retencionRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

describe('filtros de retenciones', () => {
  it('al abrir muestra todo lo vigente, sin filtros contados', () => {
    const filtros = filtrosDeRetencionesIniciales();
    expect(cantidadDeFiltrosDeRetenciones(filtros)).toBe(0);
    expect(consultaDeRetenciones(filtros)).toEqual({
      periodo: undefined,
      clienteId: undefined,
      constancia: undefined,
      estado: 'vigente',
    });
  });

  it('manda el mes como primer día y cuenta cada filtro puesto', () => {
    const filtros = { periodo: '2026-11', clienteId: 'c1', constancia: 'sin' as const, estado: 'todos' as const };
    expect(consultaDeRetenciones(filtros)).toEqual({
      periodo: '2026-11-01',
      clienteId: 'c1',
      constancia: 'sin',
      estado: 'todos',
    });
    expect(cantidadDeFiltrosDeRetenciones(filtros)).toBe(4);
  });
});

describe('qué se puede hacer con una retención', () => {
  it('la esperada y la informada se ajustan, anulan y entran a una constancia', () => {
    for (const estadoVisible of ['esperada', 'informada'] as const) {
      expect(accionesDeLaRetencion(retencionRecibida({ estadoVisible }))).toEqual({
        ajustar: true,
        anular: true,
        constancia: true,
        periodo: false,
      });
    }
  });

  it('con constancia solo se cambia el período', () => {
    expect(accionesDeLaRetencion(retencionRecibida({ estadoVisible: 'con_constancia', constanciaId: 'k1' }))).toEqual({
      ajustar: false,
      anular: false,
      constancia: false,
      periodo: true,
    });
  });

  it('la descontada sin constancia se puede amparar, pero no ajustar ni anular', () => {
    expect(accionesDeLaRetencion(retencionRecibida({ estadoVisible: 'descontada' }))).toEqual({
      ajustar: false,
      anular: false,
      constancia: true,
      periodo: false,
    });
    const descontada = retencionRecibida({ id: 'x', estadoVisible: 'descontada' });
    expect(depurarSeleccion(['x'], [descontada])).toEqual(['x']);
  });

  it('la anulada no admite nada', () => {
    expect(accionesDeLaRetencion(retencionRecibida({ estadoVisible: 'anulada', estado: 'anulada' }))).toEqual({
      ajustar: false,
      anular: false,
      constancia: false,
      periodo: false,
    });
  });
});

describe('selección para una constancia', () => {
  const a = retencionRecibida({ id: 'a', clienteId: 'c1', impuesto: 'iva' });
  const mismoGrupo = retencionRecibida({ id: 'b', clienteId: 'c1', impuesto: 'iva' });
  const otroCliente = retencionRecibida({ id: 'c', clienteId: 'c2', impuesto: 'iva' });
  const otroImpuesto = retencionRecibida({ id: 'd', clienteId: 'c1', impuesto: 'isr' });
  const conConstancia = retencionRecibida({ id: 'e', estadoVisible: 'con_constancia', constanciaId: 'k1' });

  it('sin nada marcado se puede marcar cualquiera', () => {
    expect(motivoDeNoMarcar(otroCliente, [])).toBeNull();
  });

  it('con una marcada solo caben las del mismo cliente e impuesto', () => {
    expect(motivoDeNoMarcar(mismoGrupo, [a])).toBeNull();
    expect(motivoDeNoMarcar(otroCliente, [a])).toContain('un solo cliente y un solo impuesto');
    expect(motivoDeNoMarcar(otroImpuesto, [a])).toContain('un solo cliente y un solo impuesto');
  });

  it('una retención que ya no admite constancia no explica nada: no tiene casilla', () => {
    expect(motivoDeNoMarcar(conConstancia, [a])).toBeNull();
  });

  it('marca las del mismo grupo sin las que ya tienen constancia', () => {
    const lista = [a, mismoGrupo, otroCliente, otroImpuesto, { ...conConstancia, clienteId: 'c1' }];
    expect(delMismoGrupo(a, lista).map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('depura lo marcado que ya no está o ya no se puede amparar', () => {
    const lista = [a, { ...mismoGrupo, estadoVisible: 'con_constancia' as const }];
    expect(depurarSeleccion(['a', 'b', 'z'], lista)).toEqual(['a']);
  });

  it('alterna un id y suma lo marcado', () => {
    expect(alternarId(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarId(['a', 'b'], 'a')).toEqual(['b']);
    expect(totalDeLaSeleccion([a, retencionRecibida({ monto: '0.05' })])).toBe('150.05');
  });
});

describe('textos de la tarjeta', () => {
  it('escribe el período en letras', () => {
    expect(periodoEnLetras('2026-11-01')).toBe('Noviembre de 2026');
  });

  it('muestra el porcentaje, el descuento, la referencia y el motivo solo si existen', () => {
    const sencilla = detallesDeRetencion(retencionRecibida({ porcentaje: null })).map((d) => d.etiqueta);
    expect(sencilla).toEqual(['Retenido', 'Base', 'Cuenta en']);
    const completa = detallesDeRetencion(
      retencionRecibida({
        descontadaEn: '2026-11-15',
        referenciaDeSaldoInicial: 'A-10',
        motivoDelAjuste: 'El cliente retuvo menos',
      }),
    ).map((d) => d.etiqueta);
    expect(completa).toContain('Porcentaje');
    expect(completa).toContain('Descontada el');
    expect(completa).toContain('Saldo inicial');
    expect(completa).toContain('Motivo del ajuste');
  });
});

describe('LV-9 en la lista', () => {
  it('el IVA sin constancia no anuncia un mes y la factura especial no cambia de período', () => {
    const sinPapel = detallesDeRetencion(retencionRecibida());
    expect(sinPapel).toContainEqual({ etiqueta: 'Cuenta en', valor: 'Sin constancia: todavía no se resta' });
    expect(accionesDeLaRetencion(retencionRecibida({ regla: 'iva_factura_especial' })).periodo).toBe(false);
  });
});
