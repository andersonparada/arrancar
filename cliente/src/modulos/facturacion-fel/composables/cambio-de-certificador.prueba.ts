import { describe, expect, it } from 'vitest';
import type { SituacionDelCambio } from '../servicios/conexiones.api';
import { consecuenciasDelCambio, impedimentoDelCambio, opcionesDeDestino } from './cambio-de-certificador';

const situacion: SituacionDelCambio = {
  formas: [
    { nombre: 'Mostrador', tipoDte: 'FACT', activa: true },
    { nombre: 'Vieja', tipoDte: 'FACT', activa: false },
  ],
  sinResolver: 3,
  pedidosSinEntregar: 0,
  destinos: [
    { id: 'z', nombre: 'Zeta', noEmite: ['FCAM'], pasan: 0 },
    { id: 'a', nombre: 'Alfa', noEmite: [], pasan: 2 },
  ],
};

const de = (nuevaId: string | null) => ({ nuevaId, anterior: 'Actual' });

describe('cambiar de certificador', () => {
  it('ordena los destinos por nombre', () => {
    expect(opcionesDeDestino(situacion).map((una) => una.texto)).toEqual(['Alfa', 'Zeta']);
  });

  it('dice qué pasa a la nueva, qué se queda y que no se cancele el contrato', () => {
    const texto = consecuenciasDelCambio('cambiar_certificador', situacion, de('a')).join(' ');

    expect(texto).toContain('(Mostrador) pasan a «Alfa»');
    expect(texto).toContain('2 facturas sin enviar salen por «Alfa»');
    expect(texto).toContain('1 factura, que termina');
    expect(texto).toContain('No cancele el contrato');
  });

  it('no deja confirmar sin destino o con uno que no emite lo que se vende', () => {
    expect(impedimentoDelCambio('cambiar_certificador', situacion, null)).toBe('Elija la conexión nueva.');
    expect(impedimentoDelCambio('cambiar_certificador', situacion, 'z')).toContain('no emite FCAM');
    expect(impedimentoDelCambio('cambiar_certificador', situacion, 'a')).toBeNull();
    expect(impedimentoDelCambio('cambiar_certificador', { ...situacion, destinos: [] }, null)).toContain('Primero');
  });

  it('no deja volver al portal con pedidos sin entregar y dice cómo seguir', () => {
    const conPedidos = { ...situacion, pedidosSinEntregar: 2 };

    expect(impedimentoDelCambio('volver_al_portal', conPedidos, null)).toBe(
      'Hay 2 pedidos con certificador sin entregar: entréguelos o anúlelos antes de volver al portal.',
    );
    expect(impedimentoDelCambio('cambiar_certificador', conPedidos, 'a')).toBeNull();
  });

  it('al volver al portal dice qué formas se inactivan', () => {
    const texto = consecuenciasDelCambio('volver_al_portal', situacion, de(null)).join(' ');

    expect(texto).toContain('Se inactivan estas formas de venta: Mostrador.');
    expect(texto).toContain('3 facturas, que terminan');
    expect(texto).toContain('se corrige en la ficha de su venta y sale por esta misma conexión');
    expect(impedimentoDelCambio('volver_al_portal', situacion, null)).toBeNull();
  });
});
