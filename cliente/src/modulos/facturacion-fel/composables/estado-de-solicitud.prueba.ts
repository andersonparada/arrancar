import { describe, expect, it } from 'vitest';
import type { Solicitud } from '../servicios/solicitudes.api';
import {
  botonDe,
  documentoDeLaTarjeta,
  explicacionDe,
  grupoDe,
  quienDebeResolver,
  textoDelEstado,
  textoDelIntento,
  tituloDe,
} from './estado-de-solicitud';

const solicitud = (cambios: Partial<Solicitud> = {}): Solicitud => ({
  id: '1',
  operacion: 'emitir',
  clase: 'documento',
  tipoDte: 'FACT',
  estado: 'pendiente',
  motivoDeRevision: null,
  camposConDiferencias: null,
  autorizacion: null,
  serie: null,
  numero: null,
  codigoDeRechazo: null,
  motivoDeRechazo: null,
  captura: 'automatica',
  aceptacion: null,
  autoaprobada: false,
  esDePractica: false,
  emitidoEn: '2026-12-28T14:00:00Z',
  creadoEn: '2026-12-28T14:00:00Z',
  proximoIntentoEn: '2026-12-28T14:01:00Z',
  errorDeEntrega: null,
  motivoDeLaSat: null,
  solicitadaPor: 'caja',
  conexion: 'Simulada',
  puede: { reintentar: true, esperaReanudar: false, reenviarDesde: null, subirXml: false, resolver: null },
  ...cambios,
});

const todo = () => true;
const nada = () => false;

describe('grupos de la bandeja', () => {
  it.each([
    [{ estado: 'pendiente' }, 'solas'],
    [{ estado: 'incierta' }, 'solas'],
    [{ estado: 'en_revision' }, 'usted'],
    [{ estado: 'rechazada' }, 'usted'],
    [{ estado: 'certificada', errorDeEntrega: 'Mes cerrado' }, 'usted'],
    [{ estado: 'en_revision', motivoDeLaSat: 'La SAT la rechazó' }, 'sat'],
    [{ estado: 'certificada', aceptacion: 'rechazada' }, 'sat'],
    [{ estado: 'certificada' }, 'terminadas'],
    [{ estado: 'rechazada', clase: 'prueba' }, 'terminadas'],
    [{ estado: 'cancelada' }, 'terminadas'],
  ] as const)('%o va en «%s»', (cambios, grupo) => {
    expect(grupoDe(solicitud(cambios))).toBe(grupo);
  });
});

describe('con la conexión detenida', () => {
  const detenida = solicitud({
    estado: 'incierta',
    puede: { reintentar: false, esperaReanudar: true, reenviarDesde: null, subirXml: false, resolver: null },
  });

  it('pide reanudar en vez de prometer que se resuelve sola', () => {
    expect(grupoDe(detenida)).toBe('usted');
    expect(textoDelEstado(detenida)).toBe('En espera: no se está enviando');
    expect(explicacionDe(detenida)).toBe('La conexión está detenida: reanúdela en Mi certificador.');
    expect(botonDe(detenida, todo).accion).toBe('detalle');
  });
});

describe('textos por estado', () => {
  it('cada estado se lee en palabras del operador', () => {
    expect(textoDelEstado(solicitud({ estado: 'incierta' }))).toBe('Se cortó la conexión: estamos revisando');
    expect(textoDelEstado(solicitud({ estado: 'incierta', codigoDeRechazo: 'X1' }))).toBe(
      'El certificador la rechazó; lo estamos confirmando',
    );
  });

  it('explica por qué, y no inventa cuando no hay nada', () => {
    expect(explicacionDe(solicitud({ motivoDeRevision: 'sin_respuesta' }))).toContain('No se sabe si salió');
    expect(explicacionDe(solicitud())).toBeNull();
  });

  it('nombra el documento y el intento', () => {
    expect(tituloDe(solicitud({ tipoDte: 'FCAM' }))).toBe('Factura cambiaria');
    expect(tituloDe(solicitud({ operacion: 'anular' }))).toBe('Anulación: factura');
    const intento = { numero: 2, accion: 'consultar', empezoEn: '', resultado: 'no_existe' } as const;
    expect(textoDelIntento(intento)).toBe('Se preguntó al certificador: el certificador no la tiene');
  });
});

describe('el botón de cada fila', () => {
  const enRevision = solicitud({
    estado: 'en_revision',
    puede: { reintentar: false, esperaReanudar: false, reenviarDesde: null, subirXml: true, resolver: 'usted' },
  });

  it('resolver, volver a intentar o solo ver, según lo que dice el servidor y el permiso', () => {
    expect(botonDe(enRevision, todo).accion).toBe('resolver');
    expect(botonDe(solicitud(), todo).accion).toBe('reintentar');
    expect(botonDe(enRevision, nada).accion).toBe('detalle');
    expect(botonDe(solicitud(), nada).accion).toBe('detalle');
  });

  it('dice quién debe resolverla cuando no le toca', () => {
    const propia = { ...enRevision, puede: { ...enRevision.puede, resolver: 'otra_persona' as const } };

    expect(quienDebeResolver(propia, true)).toContain('otra persona');
    expect(quienDebeResolver(enRevision, false)).toContain('permiso');
    expect(quienDebeResolver(enRevision, true)).toBeNull();
    expect(quienDebeResolver(solicitud(), true)).toBeNull();
  });
});

describe('documentoDeLaTarjeta', () => {
  const deVenta = solicitud({
    recursoDueno: 'cuentas-por-cobrar.ventas',
    documento: { visible: true, id: 'v1', referencia: 'Venta 3/2026' },
  });

  it('enlaza a la venta solo si quien mira puede verla', () => {
    expect(documentoDeLaTarjeta(deVenta, () => true)).toEqual({ texto: 'Venta 3/2026', ventaId: 'v1' });
    expect(documentoDeLaTarjeta(deVenta, () => false)).toEqual({ texto: 'Venta 3/2026', ventaId: null });
  });

  it('de otra caja no dice más, y sin documento no muestra nada', () => {
    const ajeno = solicitud({ documento: { visible: false } });
    expect(documentoDeLaTarjeta(ajeno, () => true)?.texto).toBe('Documento de otra caja');
    expect(documentoDeLaTarjeta(solicitud(), () => true)).toBeNull();
  });
});

describe('una anulación', () => {
  const anulacion = {
    operacion: 'anular',
    estado: 'en_revision',
    motivoDeRevision: 'sin_respuesta',
    puede: { esperaReanudar: false, resolver: 'otra_persona' },
  } as Solicitud;

  it('no se lee como una factura', () => {
    expect(explicacionDe(anulacion)).toContain('se anuló');
    expect(quienDebeResolver(anulacion, true)).toContain('pidió la anulación');
    expect(textoDelEstado({ ...anulacion, estado: 'certificada' })).toBe('Anulada en la SAT');
  });
});

describe('lo rechazado que ya no pide nada', () => {
  const rechazada = solicitud({ estado: 'rechazada', errorDeEntrega: null });

  it('lo corregido o visto pasa a terminadas; la anulación rechazada pide atención hasta entonces', () => {
    expect(grupoDe(rechazada)).toBe('usted');
    expect(grupoDe({ ...rechazada, atendida: true })).toBe('terminadas');
    expect(grupoDe({ ...rechazada, operacion: 'anular' })).toBe('usted');
    expect(explicacionDe({ ...rechazada, operacion: 'anular' })).toContain('su IVA se debe');
    expect(grupoDe({ ...rechazada, operacion: 'anular', atendida: true })).toBe('terminadas');
  });
});
