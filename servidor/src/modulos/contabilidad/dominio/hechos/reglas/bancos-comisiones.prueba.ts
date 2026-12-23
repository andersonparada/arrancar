import { describe, expect, it } from 'vitest';
import { ComisionConFactura } from '../errores-de-hechos.js';
import type { ContextoDeReglas, EventoParaRegla } from '../plan-de-hecho.js';
import { ReglaDeMovimientoCorregido, ReglaDeMovimientoRegistrado } from './bancos-movimientos.js';

const contexto = (comisionesConFactura: ContextoDeReglas['comisionesConFactura']): ContextoDeReglas => ({
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura,
  ajusteDeLoSalido: 'segun_destino',
});

const concepto = (admiteFactura: boolean) => ({
  conceptoId: 'concepto-1',
  claveDeSistema: null,
  actividadDeFlujo: 'operacion',
  admiteFactura,
  montoCentavos: 5_000,
});

const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2026-05-10',
  montoCentavos: 5_000,
  conceptos: [concepto(true)],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date('2026-05-10T12:00:00Z'),
});

const registrar = (datos: object, opcion: ContextoDeReglas['comisionesConFactura']) =>
  new ReglaDeMovimientoRegistrado().planear(evento('bancos.movimiento_registrado', datos), contexto(opcion));

describe('comisiones del banco con factura (CT-P15)', () => {
  it('con «por Libro de compras», una nota sin ligar de un concepto que admite factura queda con error', () => {
    expect(() => registrar(nota(), 'por_libro_de_compras')).toThrow(ComisionConFactura);
  });

  it('el error lleva el código comision_con_factura', () => {
    expect(() => registrar(nota(), 'por_libro_de_compras')).toThrow(
      expect.objectContaining({ codigo: 'comision_con_factura' }),
    );
  });

  it('con «por Bancos» la nota hace su partida', () => {
    expect(registrar(nota(), 'por_bancos')).toMatchObject({ tipo: 'partida' });
  });

  it('un concepto que no admite factura se contabiliza igual', () => {
    expect(registrar(nota({ conceptos: [concepto(false)] }), 'por_libro_de_compras')).toMatchObject({
      tipo: 'partida',
    });
  });

  it('un cheque no es una comisión: no se rechaza', () => {
    expect(registrar(nota({ tipo: 'cheque' }), 'por_libro_de_compras')).toMatchObject({ tipo: 'partida' });
  });

  it('corregir la nota a un concepto que admite factura también se rechaza', () => {
    const corregir = () =>
      new ReglaDeMovimientoCorregido().planear(
        evento('bancos.movimiento_corregido', {
          empresaId: 'e',
          movimientoId: 'mov-1',
          antes: nota({ conceptos: [concepto(false)] }),
          despues: nota({ montoCentavos: 6_000, conceptos: [{ ...concepto(true), montoCentavos: 6_000 }] }),
        }),
        contexto('por_libro_de_compras'),
      );

    expect(corregir).toThrow(ComisionConFactura);
  });
});
