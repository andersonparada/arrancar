import { describe, expect, it } from 'vitest';
import { loQueSePuede, type QuienMira, type SituacionEnLaBandeja } from './bandeja.js';

const fila = (cambios: Partial<SituacionEnLaBandeja> = {}): SituacionEnLaBandeja => ({
  clase: 'documento',
  operacion: 'emitir',
  estado: 'en_revision',
  motivoDeRevision: 'sin_respuesta',
  enviadaEn: new Date('2026-12-28T14:00:00Z'),
  errorDeEntrega: null,
  codigoDeErrorDeEntrega: null,
  solicitadaPorId: 'vendedora',
  esDePractica: false,
  conexionDetenida: false,
  ...cambios,
});

const quien = (cambios: Partial<QuienMira> = {}): QuienMira => ({
  usuarioId: 'revisora',
  esSuperacceso: false,
  conPermisoDeResolver: ['revisora'],
  margenEnMinutos: 5,
  ...cambios,
});

describe('lo que se puede hacer con una fila de la bandeja', () => {
  it('sin respuesta: otra persona resuelve, y «no salió» espera el margen', () => {
    expect(loQueSePuede(fila(), quien())).toEqual({
      reintentar: false,
      esperaReanudar: false,
      reenviarDesde: new Date('2026-12-28T14:05:00Z'),
      subirXml: true,
      confirmarAnulacion: false,
      verConstancia: false,
      marcarAceptacion: false,
      registrarEnSuMes: false,
      resolver: 'usted',
    });
  });

  it('quien facturó no resuelve si hay otra persona; sola, con motivo', () => {
    const propia = { usuarioId: 'vendedora' };

    expect(loQueSePuede(fila(), quien(propia)).resolver).toBe('otra_persona');
    expect(loQueSePuede(fila(), quien({ ...propia, conPermisoDeResolver: ['vendedora'] })).resolver).toBe(
      'usted_con_motivo',
    );
  });

  it('soporte no resuelve, salvo en la empresa de práctica', () => {
    const soporte = quien({ esSuperacceso: true });

    expect(loQueSePuede(fila(), soporte).resolver).toBe('no_es_soporte');
    expect(loQueSePuede(fila({ esDePractica: true }), soporte).resolver).toBe('usted');
  });

  it('lo que no coincide solo admite el XML', () => {
    const puede = loQueSePuede(fila({ motivoDeRevision: 'no_coincide' }), quien());

    expect(puede).toMatchObject({ reenviarDesde: null, subirXml: true });
  });

  it('se reintenta lo que espera algo; lo que se está enviando o ya terminó, no', () => {
    const de = (cambios: Partial<SituacionEnLaBandeja>) =>
      loQueSePuede(fila({ motivoDeRevision: null, ...cambios }), quien()).reintentar;

    expect([de({ estado: 'pendiente' }), de({ estado: 'incierta' }), de({ estado: 'recibida' })]).toEqual([
      true,
      true,
      true,
    ]);
    expect([de({ estado: 'enviando' }), de({ estado: 'certificada' }), de({ estado: 'rechazada' })]).toEqual([
      false,
      false,
      false,
    ]);
    expect(de({ estado: 'certificada', errorDeEntrega: 'El mes está cerrado.' })).toBe(true);
  });

  it('con la conexión detenida no se ofrece reintentar lo que no va a salir', () => {
    const de = (estado: SituacionEnLaBandeja['estado']) => {
      const puede = loQueSePuede(fila({ estado, motivoDeRevision: null, conexionDetenida: true }), quien());
      return [puede.reintentar, puede.esperaReanudar];
    };

    expect([de('pendiente'), de('incierta')]).toEqual([
      [false, true],
      [false, true],
    ]);
    expect(de('recibida')).toEqual([true, false]);
  });

  it('la certificada que no se registró porque su mes ya se declaró se puede registrar en ese mes', () => {
    const certificada = { estado: 'certificada', errorDeEntrega: 'Ya se declaró.' } as const;
    const porElMes = fila({ ...certificada, codigoDeErrorDeEntrega: 'periodo_declarado' });

    expect(loQueSePuede(porElMes, quien())).toMatchObject({ registrarEnSuMes: true, reintentar: true });
    expect(loQueSePuede(fila({ ...certificada, codigoDeErrorDeEntrega: 'otro' }), quien()).registrarEnSuMes).toBe(
      false,
    );
  });

  it('soporte no decide registrar en un mes declarado, salvo en la empresa de práctica', () => {
    const porElMes = { estado: 'certificada', codigoDeErrorDeEntrega: 'periodo_declarado' } as const;
    const soporte = quien({ esSuperacceso: true });

    expect(loQueSePuede(fila(porElMes), soporte).registrarEnSuMes).toBe(false);
    expect(loQueSePuede(fila({ ...porElMes, esDePractica: true }), soporte).registrarEnSuMes).toBe(true);
  });

  it('la anulación sin respuesta se confirma con constancia, no con el XML, y después se puede ver', () => {
    expect(loQueSePuede(fila({ operacion: 'anular' }), quien())).toMatchObject({
      ...{ confirmarAnulacion: true, subirXml: false, verConstancia: false },
    });
    const confirmada = fila({ operacion: 'anular', estado: 'certificada', tieneConstancia: true });
    expect(loQueSePuede(confirmada, quien())).toMatchObject({ confirmarAnulacion: false, verConstancia: true });
  });

  it('la SAT se marca solo en la certificada, ya registrada, sin confirmar y sin anular', () => {
    const porConfirmar = { estado: 'certificada', aceptacion: 'sin_confirmar', entregada: true } as const;

    expect(loQueSePuede(fila(porConfirmar), quien()).marcarAceptacion).toBe(true);
    for (const cambio of [{ aceptacion: 'rechazada' }, { anulada: true }, { entregada: false }]) {
      expect(loQueSePuede(fila({ ...porConfirmar, ...cambio }), quien()).marcarAceptacion).toBe(false);
    }
    expect(loQueSePuede(fila(porConfirmar), quien({ esSuperacceso: true })).marcarAceptacion).toBe(false);
  });
});
