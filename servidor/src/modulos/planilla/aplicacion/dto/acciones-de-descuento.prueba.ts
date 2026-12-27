import { describe, expect, it } from 'vitest';
import { accionesDelDescuento } from './acciones-de-descuento.js';
import type { DescuentoDto } from './descuento.dto.js';
import { conEnlacesDeAvisos } from './enlaces-de-avisos.js';
import type { ReciboDto } from './recibo.dto.js';

const descuento = (cambios: Partial<DescuentoDto> = {}) =>
  ({
    estado: 'vigente',
    clase: 'anticipo',
    formaDePago: null,
    movimientoId: null,
    descontado: '0.00',
    abonado: '0.00',
    reintegrado: '0.00',
    reintegradoPorPagar: '0.00',
    ...cambios,
  }) as DescuentoDto;

const bloqueoDe = (accion: string, cambios: Partial<DescuentoDto>) =>
  accionesDelDescuento(descuento(cambios)).find((posible) => posible.accion === accion)?.bloqueo;

describe('accionesDelDescuento', () => {
  it('cada estado ofrece lo suyo', () => {
    const de = (estado: DescuentoDto['estado']) => accionesDelDescuento(descuento({ estado })).map((a) => a.accion);

    expect(de('vigente')).toEqual(['corregir', 'terminar', 'anular']);
    expect(de('por_pagar')).toEqual(['pagar', 'anular']);
    expect(de('terminado')).toEqual(['registrar_otro']);
  });

  it('la que continúa a otra mira lo que ella retuvo, no lo de la cadena', () => {
    const continuacion = { clase: 'embargo_comun' as const, descontado: '900.00', aplicado: false };

    expect(bloqueoDe('corregir', continuacion)).toBeNull();
    expect(bloqueoDe('anular', continuacion)).toBeNull();
    expect(bloqueoDe('corregir', { ...continuacion, aplicado: true })).toContain('planilla');
  });

  it('dice por qué no se puede, sin cifras', () => {
    expect(bloqueoDe('corregir', { formaDePago: 'transferencia' })).toContain('ya pagado');
    expect(bloqueoDe('anular', { aplicado: true })).toContain('planilla');
    expect(bloqueoDe('terminar', { reintegradoPorPagar: '5.00' })).toContain('reintegro por pagar');
    expect(bloqueoDe('terminar', { reintegradoPorPagar: '5.00', clase: 'prestamo_de_tercero' })).toBeNull();
    expect(bloqueoDe('pagar', { estado: 'por_pagar', entregaPendiente: true })).toContain('retiro');
  });
});

describe('conEnlacesDeAvisos', () => {
  it('solo el aviso del mínimo desconocido lleva a la ficha de la persona', () => {
    const recibo = {
      trabajadorId: 't1',
      avisos: [
        { codigo: 'embargo_sin_minimo_conocido', detalle: null },
        { codigo: 'embargo_sin_margen', detalle: null },
      ],
    } as ReciboDto;

    const [primero, segundo] = conEnlacesDeAvisos(recibo).avisos;

    expect(primero!.enlace).toEqual({ trabajadorId: 't1' });
    expect(segundo!.enlace).toBeUndefined();
  });
});
