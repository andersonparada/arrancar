import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CuotaDeRenta } from './cuota-de-renta.js';
import { CuotaNoDocumentada, CuotaNoPendiente } from './errores-de-cuota.js';

const cuota = () =>
  CuotaDeRenta.reconstruir({
    id: Identificador.nuevo(),
    empresaId: Identificador.nuevo(),
    contratoId: Identificador.nuevo(),
    numero: 1,
    vencimiento: '2026-01-05',
    periodoDesde: '2026-01-01',
    periodoHasta: '2026-01-31',
    formaDeRenta: 'dinero',
    porcentajeDeCosecha: null,
    monto: '1500.00',
    moneda: 'GTQ',
    producto: null,
    unidadDeEspecie: null,
    cantidad: null,
    estado: 'pendiente',
    referencia: null,
    marcadaEn: null,
    marcadaPor: null,
    motivoDeOmision: null,
  });

const marca = { usuarioId: crypto.randomUUID(), cuando: new Date('2026-02-01T10:00:00Z') };

describe('CuotaDeRenta', () => {
  it('marcar la documenta con la referencia recortada y quién y cuándo', () => {
    const c = cuota();
    c.marcar({ ...marca, referencia: '  FEL A-123  ' });

    expect(c.instantanea()).toMatchObject({
      estado: 'documentada',
      referencia: 'FEL A-123',
      marcadaPor: marca.usuarioId,
      marcadaEn: marca.cuando,
    });
  });

  it('una referencia vacía es «sin referencia»', () => {
    const c = cuota();
    c.marcar({ ...marca, referencia: '   ' });

    expect(c.instantanea().referencia).toBeNull();
  });

  it('desmarcar la devuelve a pendiente y borra la marca', () => {
    const c = cuota();
    c.marcar({ ...marca, referencia: 'R-1' });
    c.desmarcar();

    expect(c.instantanea()).toMatchObject({ estado: 'pendiente', referencia: null, marcadaEn: null, marcadaPor: null });
  });

  it('solo se desmarca una cuota documentada', () => {
    expect(() => cuota().desmarcar()).toThrow(CuotaNoDocumentada);
  });

  it('omitir guarda el motivo recortado', () => {
    const c = cuota();
    c.omitir({ ...marca, motivo: ' Renta condonada ' });

    expect(c.instantanea()).toMatchObject({ estado: 'omitida', motivoDeOmision: 'Renta condonada' });
  });

  it('una cuota documentada u omitida no se marca ni se omite', () => {
    const documentada = cuota();
    documentada.marcar({ ...marca, referencia: null });
    const omitida = cuota();
    omitida.omitir({ ...marca, motivo: 'Condonada' });

    expect(() => documentada.omitir({ ...marca, motivo: 'x' })).toThrow(CuotaNoPendiente);
    expect(() => omitida.marcar({ ...marca, referencia: null })).toThrow(CuotaNoPendiente);
  });
});
