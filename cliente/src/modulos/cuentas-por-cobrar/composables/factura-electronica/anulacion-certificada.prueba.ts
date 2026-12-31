import { describe, expect, it } from 'vitest';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import {
  estadoDeLaAnulacion,
  facturaSegunLoDevuelto,
  insigniaDeLaFicha,
  mensajeDeAnulacion,
  modoDeAnulacion,
  resumenDeLaAnulacion,
} from './anulacion-certificada';

type Estado = NonNullable<FacturaElectronica['anulacion']>['estado'];

const factura = (estado?: Estado, porQueFalta: string | null = null) =>
  ({
    estado: 'certificada',
    documento: { serie: 'A1', numero: '7', autorizacion: 'x' },
    anulacion: estado ? { estado, porQueFalta } : null,
  }) as FacturaElectronica;

const venta = (estado?: Estado, porQueFalta: string | null = null) => ({
  estado: 'vigente' as const,
  facturaElectronica: factura(estado, porQueFalta),
});

describe('cómo se anula cada venta', () => {
  it('sin certificador o sin certificar, en el acto', () => {
    expect(modoDeAnulacion({ estado: 'vigente' })).toBe('directa');
    const pendiente = { estado: 'certificando' } as FacturaElectronica;
    expect(modoDeAnulacion({ estado: 'vigente', facturaElectronica: pendiente })).toBe('directa');
  });

  it('certificada se pide; con la factura ya anulada se termina', () => {
    expect(modoDeAnulacion(venta())).toBe('pedir');
    expect(modoDeAnulacion(venta('rechazado'))).toBe('pedir');
    expect(modoDeAnulacion(venta('por_completar'))).toBe('terminar');
    expect(resumenDeLaAnulacion(factura(), 'pedir')[0]).toContain('serie A1, número 7');
    expect(resumenDeLaAnulacion(factura(), 'terminar')[0]).toContain('ya está anulada');
  });
});

describe('lo que dice la ficha', () => {
  it('pedida, rechazada, por completar y anulada', () => {
    expect(estadoDeLaAnulacion(venta())).toBeNull();
    expect(estadoDeLaAnulacion(venta('en_tramite'))).toContain('Nada cambia');
    expect(estadoDeLaAnulacion(venta('rechazado', 'La SAT no la admite'))).toContain('La SAT no la admite.');
    expect(estadoDeLaAnulacion(venta('por_completar', 'El turno cambió.'))).toContain('El turno cambió.');
    expect(insigniaDeLaFicha(venta('en_tramite')).texto).toBe('Anulación pedida');
    expect(insigniaDeLaFicha(venta('por_completar')).texto).toBe('Anulada en la SAT');
    expect(insigniaDeLaFicha({ ...venta('hecho'), estado: 'anulada' }).texto).toBe('Factura anulada');
    expect(insigniaDeLaFicha(venta('rechazado')).texto).toBe('Factura lista');
  });

  it('atascada, dice por qué y no promete que avanza sola', () => {
    const atascada = (anuladaEnLaSat: boolean) => {
      const base = venta('en_tramite');
      base.facturaElectronica.anulacion!.atasco = { explicacion: 'Falta registrarla.', anuladaEnLaSat };
      return base;
    };
    expect(estadoDeLaAnulacion(atascada(true))).toBe('Falta registrarla.');
    expect(insigniaDeLaFicha(atascada(true)).texto).toBe('Anulada en la SAT');
    expect(insigniaDeLaFicha(atascada(false)).texto).toBe('Anulación detenida');
  });

  it('al pedirla no dice que ya se anuló', () => {
    expect(mensajeDeAnulacion(venta('en_tramite'), false)).toBe('Anulación pedida al certificador.');
    expect(mensajeDeAnulacion({ estado: 'anulada' }, true)).toBe('Venta anulada. Quedó autoaprobada por usted.');
  });
});

describe('con mercadería devuelta', () => {
  const factura = { acciones: { anular: true } } as FacturaElectronica;

  it('no se ofrece anular: primero las devoluciones', () => {
    expect(facturaSegunLoDevuelto(factura, '336.00').acciones.anular).toBe(false);
    expect(facturaSegunLoDevuelto(factura, '0.00').acciones.anular).toBe(true);
    expect(facturaSegunLoDevuelto(factura).acciones.anular).toBe(true);
  });
});
