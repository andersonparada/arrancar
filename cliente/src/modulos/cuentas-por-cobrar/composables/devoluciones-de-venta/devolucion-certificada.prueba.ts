import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosParaDevolver, DevolverConCertificador } from '../../servicios/devoluciones-de-venta.api';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import {
  avisosDelCamino,
  avisosDelSaldo,
  estadoDeLaNota,
  escritoDeLaNota,
  notasDeLaDevolucion,
  pasoDeLaDevolucion,
  pideClienteDelSaldo,
  prologoDeLaConfirmacion,
  textoDelBotonDeDevolver,
} from './devolucion-certificada';
import { destinosDe, repartoDe } from './dinero-de-la-devolucion';
import { devolucionPedida, edicionInicial, resumenDeLaDevolucion } from './edicion-de-devolucion-de-venta';
import { erroresDeLaDevolucion } from './errores-de-la-devolucion';

const CERTIFICADOR: DevolverConCertificador = {
  ...{ camino: 'nota_del_certificador', tipoDeNota: 'NCRE', puedeEntregarDinero: false },
  ...{ sinCliente: false, porCompletar: null, esperando: false, avisos: [] },
};

const datos = (certificador?: Partial<DevolverConCertificador>): DatosParaDevolver => ({
  ...{ ventaId: 'v1', clase: 'formal', numeroImpreso: 'A-1', fecha: '2026-02-01', nombreDelCliente: 'Juan' },
  ...{ total: '112.00', deudaDeLaVenta: '0.00', retenido: '0.00', maximoPorDevolver: '112.00' },
  ...{ destinosPosibles: ['entregar', 'a_favor'], pagadaConCheque: false, plazoVencido: false },
  montoSinAutorizacion: '0.00',
  ...(certificador && { certificador: { ...CERTIFICADOR, ...certificador } }),
  lineas: [
    {
      ...{ lineaId: 'l1', lineaDeComboId: null, descripcion: 'Maíz', tipo: 'articulo', porDescargar: false },
      ...{ vendida: '1.0000', devuelta: '0.0000', porDevolver: '1.0000', total: '112.00', devuelto: '0.00' },
      salidas: [],
    },
  ],
  entrega: {
    ...{ deTurno: false, turno: null, mediosDelPago: ['efe'], bancos: null },
    medios: [{ id: 'efe', nombre: 'Efectivo', esEfectivo: true, esCheque: false }],
  },
});

const escrita = (de: DatosParaDevolver) => ({
  ...edicionInicial(de, { hoy: '2026-02-02' }),
  ...{ cantidades: { l1: '1' }, motivo: 'Sobró', recibidoPor: 'Juan' },
});

const CLAVE = { claveDeIdempotencia: 'k' };

beforeEach(() => setActivePinia(createPinia()));

describe('devolver de una factura del certificador', () => {
  it('sin certificador no cambia nada: nota escrita a mano, sin avisos ni prólogo', () => {
    const control = datos();
    expect(pasoDeLaDevolucion(control)).toBe('formulario');
    expect(avisosDelCamino(control)).toEqual([]);
    expect(prologoDeLaConfirmacion(control)).toBe('');
    expect(textoDelBotonDeDevolver(control)).toBe('Devolver');
    expect(erroresDeLaDevolucion(control, { ...escrita(control), destino: 'entregar' })).toHaveProperty('nota.serie');
    expect(devolucionPedida(control, escrita(control), CLAVE).nota).not.toBeNull();
  });

  it('la nota la pide el sistema: no se escribe ni se manda', () => {
    const conNota = datos({});
    const edicion = { ...escrita(conNota), destino: 'entregar' as const };
    expect(erroresDeLaDevolucion(conNota, edicion)).toEqual({});
    expect(devolucionPedida(conNota, edicion, CLAVE).nota).toBeNull();
    expect(textoDelBotonDeDevolver(conNota)).toBe('Pedir la nota de crédito');
    expect(prologoDeLaConfirmacion(conNota)).toContain('nada cambia hasta que la SAT');
    expect(textoDelBotonDeDevolver(datos({ tipoDeNota: 'NABN' }))).toBe('Pedir la nota de abono');
  });

  it('lo que avisa el Libro se ve en la pantalla y al confirmar, antes de pedir la nota', () => {
    const tarde = datos({ avisos: ['La SAT podría no aceptar la rebaja.'] });
    expect(avisosDelCamino(tarde)).toContain('La SAT podría no aceptar la rebaja.');
    expect(prologoDeLaConfirmacion(tarde)).toContain('La SAT podría no aceptar la rebaja. Se pedirá');
  });

  it('mientras se espera o si hay que anular no hay formulario', () => {
    expect(pasoDeLaDevolucion(datos({ esperando: true }))).toBe('esperando');
    expect(pasoDeLaDevolucion(datos({ camino: 'anular_y_facturar' }))).toBe('anular');
  });

  it('fuera de plazo sin el permiso especial el dinero no sale, ni confirmando el cheque', () => {
    const fuera = datos({ camino: 'extemporanea' });
    expect(destinosDe({ ...fuera, pagadaConCheque: true }, true)).toEqual(['a_favor']);
    expect(destinosDe(datos({ camino: 'extemporanea', puedeEntregarDinero: true }), false)).toEqual([
      'entregar',
      'a_favor',
    ]);
  });

  it('quien autoriza sacar dinero fuera de plazo lee que la factura no cambia', () => {
    const fuera = datos({ camino: 'extemporanea', puedeEntregarDinero: true });
    const aviso = 'devolución fuera de plazo: la factura y el IVA no cambian';
    expect(resumenDeLaDevolucion(fuera, { ...escrita(fuera), destino: 'entregar' })).toContain(aviso);
    expect(resumenDeLaDevolucion(fuera, { ...escrita(fuera), destino: 'a_favor' })).not.toContain(aviso);
    const conNota = datos({});
    expect(resumenDeLaDevolucion(conNota, { ...escrita(conNota), destino: 'entregar' })).not.toContain(aviso);
  });

  it('sin cliente, el saldo pide la ficha y va a su nombre', () => {
    const sinCliente = datos({ camino: 'extemporanea', sinCliente: true });
    const edicion = escrita(sinCliente);
    expect(pideClienteDelSaldo(sinCliente, 11200)).toBe(true);
    expect(erroresDeLaDevolucion(sinCliente, edicion)).toEqual({
      clienteDelSaldo: 'Busque y elija a quién queda el saldo.',
    });
    const conFicha = { ...edicion, clienteDelSaldo: { id: 'c1', nombre: 'Ana', identificador: null } };
    expect(erroresDeLaDevolucion(sinCliente, conFicha)).toEqual({});
    expect(devolucionPedida(sinCliente, conFicha, CLAVE).clienteDelSaldoId).toBe('c1');
    expect(resumenDeLaDevolucion(sinCliente, conFicha)).toContain('a favor de Ana.');
  });

  it('por completar: viene escrito lo de la nota', () => {
    const porCompletar = {
      porQueFalta: 'El turno ya no está abierto',
      lineas: [{ lineaId: 'l1', cantidad: '1', lotes: [{ movimientoDeSalidaId: 's1', cantidad: '1' }] }],
    };
    const pendiente = datos({ porCompletar });
    expect(escritoDeLaNota(pendiente)).toEqual({ cantidades: { l1: '1' }, lotes: { s1: '1' }, destinos: {} });
    expect(edicionInicial(pendiente, { hoy: '2026-02-02' }).cantidades).toEqual({ l1: '1' });
    expect(textoDelBotonDeDevolver(pendiente)).toBe('Terminar la devolución');
    expect(avisosDelCamino(pendiente)[0]).toContain('El turno ya no está abierto.');
  });

  it('dice en qué va la nota y lo que queda de una devolución hecha', () => {
    const factura = (devolucion: FacturaElectronica['devolucion']) => ({ devolucion }) as FacturaElectronica;
    expect(estadoDeLaNota(factura(null))).toBeNull();
    expect(estadoDeLaNota(factura({ estado: 'en_tramite', porQueFalta: null }))).toContain('se pidió');
    expect(estadoDeLaNota(factura({ estado: 'rechazado', porQueFalta: 'NIT no existe' }))).toContain('NIT no existe.');
    const hecha = { porRegularizar: true } as Parameters<typeof notasDeLaDevolucion>[0];
    expect(notasDeLaDevolucion(hecha)).toHaveLength(1);
  });
});

describe('el saldo de una devolución fuera de plazo', () => {
  const comprada = { ...datos(), maximoPorDevolver: '336.00', soloAFavor: '224.00' };
  const escrito = { destino: 'entregar' as const, chequeConfirmado: false, medioId: null };

  it('entrega solo lo pagado con dinero real y deja lo demás a favor', () => {
    expect(repartoDe(comprada, 22400, escrito)).toMatchObject({ entregado: 11200, aFavor: 11200, marcado: 11200 });
    expect(repartoDe(comprada, 11200, escrito)).toMatchObject({ entregado: 11200, aFavor: 0, marcado: 0 });
    expect(repartoDe({ ...comprada, soloAFavor: '0.00' }, 22400, escrito)).toMatchObject({ entregado: 22400 });
  });

  it('explica por qué parte no se entrega', () => {
    expect(avisosDelSaldo(comprada, { aFavor: 11200, marcado: 11200 }, null)[0]).toContain('fuera de plazo');
  });

  it('avisa si la ficha no tiene NIT ni DPI, solo en una venta con certificador', () => {
    const reparto = { aFavor: 11200, marcado: 0 };
    const conAviso = avisosDelSaldo(datos({ fichaSinIdentificacion: true }), reparto, null);

    expect(conAviso).toEqual([expect.stringContaining('no tiene NIT ni DPI')]);
    expect(avisosDelSaldo(datos({ fichaSinIdentificacion: true }), reparto, { sinIdentificacion: false })).toEqual([]);
    expect(avisosDelSaldo(datos(), reparto, { sinIdentificacion: true })).toEqual([]);
  });
});
