import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Autorizacion } from '../../servicios/embargos.tipos';
import type { PagoDeRetencion } from '../../servicios/retenciones.tipos';
import { edicionRepetida } from '../embargos/repetir-resolucion';
import { avisosVisibles, detallesDelPago, textoDeLaAutorizacion } from '../retenciones/detalles-del-pago';
import { erroresDelComprobante } from '../retenciones/usar-ficha-de-pago-de-retencion';
import { accionesDeLaFicha } from './acciones-de-la-ficha';
import { datosDeInforme, erroresDeInforme, informeVacio } from './edicion-de-informe';
import { historiaDeLaOrden } from './historia-de-la-orden';
import { errorDelTexto } from './usar-motivo';
import { preguntaDeAcuse, preguntaDeConfirmarAnulacion } from './preguntas-de-la-orden';

beforeEach(() => setActivePinia(createPinia()));

const orden = (cambios: Partial<Descuento> = {}) =>
  ({ id: 'd', estado: 'vigente', orden: { porCompletar: false }, ...cambios }) as Descuento;
const PERMISOS = { verMontos: true, editar: true, anular: true, crear: true };
const solicitud = (cambios: Partial<Autorizacion>) =>
  ({ tipo: 'anular', estado: 'autorizada', ...cambios }) as Autorizacion;

describe('acciones de la ficha', () => {
  it('ofrece las correcciones y las resoluciones a quien edita y ve montos', () => {
    const acciones = accionesDeLaFicha(orden(), [], PERMISOS);
    expect(acciones.correcciones.map(({ valor }) => valor)).toEqual(['oficio', 'recepcion', 'entrega']);
    expect(acciones).toMatchObject({ registrarResolucion: true, anotarInforme: true, confirmarAnulacion: false });
  });

  it('sin permiso no aparece nada', () => {
    const acciones = accionesDeLaFicha(orden(), [], {
      verMontos: false,
      editar: true,
      anular: true,
      crear: false,
    });
    expect(acciones).toEqual({
      correcciones: [],
      registrarResolucion: false,
      anotarInforme: false,
      confirmarAnulacion: false,
    });
  });

  it('de una anulada sin confirmar ofrece confirmar, y no de una ya confirmada o pedida', () => {
    const anulada = orden({ estado: 'anulado' });
    expect(accionesDeLaFicha(anulada, [], PERMISOS)).toMatchObject({ correcciones: [], confirmarAnulacion: true });
    expect(accionesDeLaFicha(anulada, [solicitud({})], PERMISOS).confirmarAnulacion).toBe(false);
    expect(accionesDeLaFicha(anulada, [solicitud({ estado: 'solicitada' })], PERMISOS).confirmarAnulacion).toBe(false);
    expect(accionesDeLaFicha(anulada, [solicitud({ estado: 'rechazada' })], PERMISOS).confirmarAnulacion).toBe(true);
  });
});

describe('el informe al juzgado', () => {
  it('pide asunto, medio y una fecha que no sea futura', () => {
    const vacio = informeVacio('2026-12-25');
    expect(Object.keys(erroresDeInforme(vacio, '2026-12-25'))).toEqual(['asunto', 'medio']);
    expect(erroresDeInforme({ ...vacio, fecha: '2026-12-26' }, '2026-12-25').fecha).toBeDefined();
  });

  it('manda nulo lo que no se escribió y conserva la planilla', () => {
    const lleno = { ...informeVacio('2026-12-25', { planillaId: 'p', asunto: 'disputa' }), medio: 'correo' as const };
    expect(datosDeInforme(lleno)).toEqual({
      ...{ planillaId: 'p', asunto: 'disputa', fecha: '2026-12-25', medio: 'correo' },
      ...{ acuse: null, notas: null },
    });
  });

  it('las preguntas piden el largo que el servidor acepta', () => {
    const confirmar = preguntaDeConfirmarAnulacion(async () => undefined);
    expect(errorDelTexto('corto', confirmar)).toContain('10');
    expect(
      errorDelTexto(
        'R-4',
        preguntaDeAcuse(async () => undefined),
      ),
    ).toBeNull();
  });
});

const pago = {
  id: 'p1',
  numero: 3,
  anio: 2026,
  fecha: '2026-12-10',
  fechaDeAnulacion: '2026-12-12',
  monto: '300.00',
  estado: 'anulado',
  forma: 'sin_banco',
  medioReal: 'cheque',
  entrega: 'al_juzgado',
  receptor: 'Juzgado 1',
  beneficiario: { id: 'b', nombre: 'Ana' },
} as PagoDeRetencion;

describe('historia y pago', () => {
  it('ordena lo más reciente primero y cuenta la anulación del pago', () => {
    const sucesos = historiaDeLaOrden({
      orden: { fechaDeNotificacion: '2026-11-01' },
      resoluciones: [],
      autorizaciones: [],
      informes: [],
      pagos: [pago],
    });
    expect(sucesos.map(({ clave }) => clave)).toEqual(['anulado-p1', 'pago-p1', 'recepcion']);
  });

  it('el pago dice a quién y cómo salió; sin Contabilidad no se nombra al contador', () => {
    const etiquetas = detallesDelPago(pago).map(({ etiqueta }) => etiqueta);
    expect(etiquetas).toEqual(
      expect.arrayContaining(['Beneficiario', 'Quién recibe', 'Cómo salió', 'Comprobante', 'Anulado el']),
    );
    const avisos = [
      { codigo: 'salida_de_caja_por_pasar_al_banco', detalle: 'x' },
      { codigo: 'revise_el_recibo', detalle: 'y' },
    ];
    expect(avisosVisibles(avisos, false)).toHaveLength(1);
    expect(avisosVisibles(avisos, true)).toHaveLength(2);
  });

  it('la señal de quien autorizó dice quién, y lo que no consta se omite', () => {
    const texto = textoDeLaAutorizacion({
      por: 'liberacion',
      nombre: null,
      usuarioDesde: null,
      autorizadaEl: '2026-12-10T10:00:00Z',
      ultimoCambioDeContrasena: null,
      contrasenaPuestaPorOtro: false,
    });
    expect(texto).toContain('Autorizó liberar el dinero: no consta');
    expect(texto).not.toContain('contraseña');
  });

  it('el comprobante pide número y fecha no futura', () => {
    const errores = erroresDelComprobante({ abierta: true, numero: ' ', fecha: '2027-01-01' }, '2026-12-25');
    expect(Object.keys(errores)).toEqual(['numero', 'fecha']);
  });
});

describe('registrar otra vez una resolución', () => {
  it('copia datos y órdenes y vuelve a pedir que confirme que llegó del juzgado', () => {
    const edicion = edicionRepetida(
      {
        ...{ id: 'r', descuentoId: 'd', anulada: false, motivoDeAnulacion: null },
        ...{ tipo: 'levantamiento', numero: null, fecha: '2026-12-01', recibidaEl: '2026-12-02', recibidaPor: 'Luis' },
        ...{ dejaDeRetenerDesde: null, destinoDeLoRetenido: 'no_lo_dice', firmeza: 'consta' },
        ...{ montoAlcanzado: null, notas: null, favoreceAEsta: true },
        otrasOrdenes: [{ descuentoId: 'e', favorecida: false }],
      },
      '2026-12-25',
    );
    expect(edicion).toMatchObject({ sinNumero: true, favoreceAEsta: 'si', otras: { e: 'nombra' } });
    expect(edicion.llegoDelJuzgado).toBe(false);
  });
});
