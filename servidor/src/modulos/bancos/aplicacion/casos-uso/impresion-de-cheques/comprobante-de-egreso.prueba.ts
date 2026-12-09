import { describe, expect, it } from 'vitest';
import type { ChequeParaImprimir } from '../../puertos/impresion-de-cheques.js';
import { QUETZALES_DEL_CHEQUE } from '../../../dominio/moneda-del-cheque.js';
import { armarComprobanteDeEgreso, LEYENDA_DEL_COMPROBANTE } from './comprobante-de-egreso.js';

type Solicitud = NonNullable<ChequeParaImprimir['movimiento']>['solicitud'];

function comprobanteCon(solicitud: Solicitud) {
  const cheque: ChequeParaImprimir = {
    chequeId: 'c1',
    numero: 7,
    estado: 'emitido',
    impresoEn: null,
    noNegociable: false,
    chequeraId: 'q1',
    serie: null,
    chequeraDeApertura: false,
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
    versionDePlantilla: 1,
    ajusteDeFormato: {},
    huellaProbada: null,
    movimiento: {
      id: 'm1',
      fecha: '2026-12-01',
      montoCentavos: 50000,
      moneda: QUETZALES_DEL_CHEQUE,
      beneficiario: 'Proveedor',
      conceptoNombre: 'Pago',
      referencia: null,
      observaciones: null,
      paraAbonoEnCuenta: false,
      moduloDeOrigen: null,
      elaboro: 'Ana Gómez',
      solicitud,
    },
    cuenta: { nombre: 'Operativa', numero: '1-2', banco: 'Banrural' },
    impresiones: 0,
  };
  return armarComprobanteDeEgreso({
    cheque,
    empresa: { nombre: 'Rancho', nit: null },
    detalle: null,
    esReimpresion: false,
  });
}

const rotulosYNombres = (solicitud: Solicitud) =>
  comprobanteCon(solicitud).firmas.map(({ rotulo, nombre }) => [rotulo, nombre]);

describe('las firmas del comprobante (A-6)', () => {
  it('sin solicitud, elaboró quien emitió y autorizó queda en blanco', () => {
    expect(rotulosYNombres(null)).toEqual([
      ['Elaboró', 'Ana Gómez'],
      ['Revisó', null],
      ['Autorizó', null],
      ['Recibí conforme', null],
    ]);
    expect(comprobanteCon(null).leyenda).toBe(LEYENDA_DEL_COMPROBANTE);
  });

  it('con un aprobador, elaboró el solicitante y autorizó el aprobador', () => {
    const firmas = rotulosYNombres({ solicitante: 'Luis Ruiz', aprobadores: ['Marta Paz'] });
    expect(firmas).toEqual([
      ['Elaboró', 'Luis Ruiz'],
      ['Revisó', null],
      ['Autorizó', 'Marta Paz'],
      ['Recibí conforme', null],
    ]);
  });

  it('con dos aprobadores hay una firma de autorización por cada uno y la leyenda aclara lo del banco', () => {
    const solicitud = { solicitante: 'Luis Ruiz', aprobadores: ['Marta Paz', 'Pedro Díaz'] };
    expect(rotulosYNombres(solicitud).filter(([rotulo]) => rotulo === 'Autorizó')).toEqual([
      ['Autorizó', 'Marta Paz'],
      ['Autorizó', 'Pedro Díaz'],
    ]);
    expect(comprobanteCon(solicitud).leyenda).toContain('no sustituye las firmas registradas en el banco');
  });
});
