import { describe, expect, it } from 'vitest';
import { avisosDeLaFecha, diasEntre, exigirDentroDelPlazo, pasoElPlazo } from './plazo-de-emision.js';
import {
  avisosDeCambioDeMes,
  fechaDeLaReemision,
  motivoDeLaReemision,
  receptorCorregido,
  type VentaPorReemitir,
} from './reemision-de-factura.js';

const plazo = { diasDeAviso: 3, diasMaximos: 5 };
const momento = { hoy: '2027-02-02', plazo };
const rechazada = (cambios: Partial<VentaPorReemitir> = {}): VentaPorReemitir => ({
  estado: 'vigente',
  estadoFiscal: 'rechazado',
  fechaDeEntrega: '2027-02-01',
  clienteId: 'cliente',
  receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor Final' },
  ...cambios,
});
const conSuFecha = { conFechaDeHoy: false };
const conLaDeHoy = { conFechaDeHoy: true };

describe('el plazo de emisión', () => {
  it('cuenta días calendario, también entre meses', () => {
    expect(diasEntre('2027-01-31', '2027-02-02')).toBe(2);
    expect(pasoElPlazo('2027-01-28', '2027-02-02', plazo)).toBe(false);
    expect(pasoElPlazo('2027-01-27', '2027-02-02', plazo)).toBe(true);
  });

  it('avisa desde el tercer día y bloquea pasado el máximo', () => {
    expect(avisosDeLaFecha('2027-01-31', '2027-02-02', plazo)).toEqual([]);
    expect(avisosDeLaFecha('2027-01-30', '2027-02-02', plazo)).toHaveLength(1);
    expect(() => exigirDentroDelPlazo('2027-01-27', '2027-02-02', plazo)).toThrow(/más de 5 días/);
  });
});

describe('con qué fecha se vuelve a pedir la factura', () => {
  it('dentro del plazo va con la fecha de la venta, y la de hoy no se ofrece', () => {
    expect(fechaDeLaReemision(rechazada(), conSuFecha, momento)).toBe('2027-02-01');
    expect(() => fechaDeLaReemision(rechazada(), conLaDeHoy, momento)).toThrow(/solo se emite pasados/);
  });

  it('pasado el plazo solo va con la de hoy, también si aún no ha salido', () => {
    const vieja = rechazada({ fechaDeEntrega: '2027-01-20' });

    expect(() => fechaDeLaReemision(vieja, conSuFecha, momento)).toThrow(/emítala con la fecha de hoy/);
    expect(fechaDeLaReemision(vieja, conLaDeHoy, momento)).toBe('2027-02-02');
    expect(fechaDeLaReemision({ ...vieja, estadoFiscal: 'por_certificar' }, conLaDeHoy, momento)).toBe('2027-02-02');
  });

  it('no se toca lo anulado, lo que ya tiene factura, lo pendiente en plazo ni un pedido sin entregar', () => {
    const intento = (venta: VentaPorReemitir) => () => fechaDeLaReemision(venta, conSuFecha, momento);

    expect(intento(rechazada({ estado: 'anulada' }))).toThrow(/anulada/);
    expect(intento(rechazada({ estadoFiscal: 'certificado' }))).toThrow(/Solo se corrige/);
    expect(intento(rechazada({ estadoFiscal: 'por_certificar' }))).toThrow(/no está rechazada/);
    expect(intento(rechazada({ fechaDeEntrega: null }))).toThrow(/al entregarlo/);
  });

  it('avisa si la factura cae en otro mes que la venta', () => {
    expect(avisosDeCambioDeMes('2027-01-31', '2027-02-02')).toHaveLength(1);
    expect(avisosDeCambioDeMes('2027-02-01', '2027-02-02')).toEqual([]);
  });
});

describe('el receptor corregido', () => {
  const conCliente = { clienteId: 'cliente' };
  const corregido = (pedido: Parameters<typeof receptorCorregido>[0]) => receptorCorregido(pedido, conCliente);

  it('limpia el NIT y el CUI, y a consumidor final admite ir sin nombre', () => {
    expect(corregido({ clase: 'nit', identificacion: ' 123456-k ', nombre: ' Molino ' })).toEqual({
      clase: 'nit',
      identificacion: '123456K',
      nombre: 'Molino',
    });
    expect(corregido({ clase: 'cui', identificacion: '1234 56789 0101', nombre: 'Ana' }).identificacion).toBe(
      '1234567890101',
    );
    expect(corregido({ clase: 'cf' })).toEqual({
      clase: 'cf',
      identificacion: 'CF',
      nombre: 'Consumidor Final',
    });
  });

  it('con NIT o CUI pide identificación y nombre', () => {
    expect(() => corregido({ clase: 'nit', nombre: 'Molino' })).toThrow(/NIT o el CUI/);
    expect(() => corregido({ clase: 'nit', identificacion: 'cf', nombre: 'Molino' })).toThrow(/NIT o el CUI/);
    expect(() => corregido({ clase: 'cui', identificacion: '1' })).toThrow(/nombre/);
  });

  it('sin cliente solo admite consumidor final: el Libro no anota un NIT sin ficha', () => {
    const sinCliente = { clienteId: null };
    const conNit = { clase: 'nit', identificacion: '1111111-9', nombre: 'Molino' } as const;
    const conCui = { clase: 'cui', identificacion: '1234567890101', nombre: 'Ana' } as const;

    expect(() => receptorCorregido(conNit, sinCliente)).toThrow(/no tiene cliente/);
    expect(() => receptorCorregido(conCui, sinCliente)).toThrow(/no tiene cliente/);
    expect(receptorCorregido({ clase: 'cf', nombre: 'Ana' }, sinCliente).nombre).toBe('Ana');
  });
});

describe('el motivo que queda en la auditoría', () => {
  const anterior = { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor Final' } as const;
  const otro = { clase: 'nit', identificacion: '11111119', nombre: 'Molino' } as const;

  it('dice si cambió el receptor, la fecha, ambos o nada', () => {
    expect(motivoDeLaReemision(anterior, otro, conSuFecha)).toBe('Cambia a nombre de quién sale la factura');
    expect(motivoDeLaReemision(anterior, null, conLaDeHoy)).toBe('Se emite con la fecha de hoy');
    expect(motivoDeLaReemision(anterior, otro, conLaDeHoy)).toMatch(/quién sale y se emite con la fecha de hoy/);
    expect(motivoDeLaReemision(anterior, { ...anterior }, conSuFecha)).toBe('Se vuelve a pedir la factura sin cambios');
  });
});
