import { beforeEach, describe, expect, it } from 'vitest';
import { PeriodoContableCerrado } from '../../../dominio/errores-de-partida.js';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
});

const registrado = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(cambios), 2);
const eliminado = (fecha: string) =>
  eventoRegistrado(
    'libro-de-compras.documento_eliminado',
    {
      documentoId: 'doc-1',
      empresaId: 'e',
      destino: 'cuentas-por-pagar',
      fecha,
    },
    2,
  );

describe('contabilizar lo que otros módulos registran', () => {
  it('una factura queda como partida automática cuadrada, con su hecho y su origen', async () => {
    const evento = registrado();

    await e.avisar(evento);

    const [partida] = e.partidasAutomaticas();
    expect(partida!.instantanea()).toMatchObject({
      estado: 'contabilizada',
      tipo: 'automatica',
      fecha: '2026-03-10',
      fechaDelHecho: '2026-03-10',
      hechoEventoId: evento.id,
      origenModulo: 'libro-de-compras.documentos',
      origenDocumentoId: 'doc-1',
      glosa: 'Factura A-123',
      total: 112_000,
      numero: 1,
    });
    const lineas = partida!.lineas;
    expect(lineas.map((l) => [l.cuentaId, l.debe, l.haber])).toEqual([
      [e.cuentasDeHechos.gasto.id, 100_000, 0],
      [e.cuentasDeHechos.iva.id, 12_000, 0],
      [e.cuentasDeHechos.proveedores.id, 0, 112_000],
    ]);
    expect(lineas[2]!.terceroId).toBe('tercero-1');
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado', intentos: 1 });
  });

  it('procesar dos veces el mismo evento no repite la partida', async () => {
    const evento = registrado();

    await e.avisar(evento);
    await e.avisar(evento);

    expect(e.partidasAutomaticas()).toHaveLength(1);
    expect(e.hechos.de(evento.id)?.intentos).toBe(1);
  });

  it('un evento que Contabilidad no sabe contabilizar no deja hecho', async () => {
    const evento = eventoRegistrado('bancos.algo_raro', {});

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toBeUndefined();
  });

  it('sin la contabilidad iniciada no hace nada', async () => {
    e.inicios.vaciar();
    const evento = registrado();

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toBeUndefined();
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });

  it('un documento anterior al inicio queda como tal y no lleva partida', async () => {
    const evento = registrado({ fechaEmision: '2025-12-31', fechaDeEfecto: '2025-12-31' });

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'anterior_al_inicio', fechaDelHecho: '2025-12-31' });
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });

  it('autorizar un documento por pagar queda sin partida', async () => {
    const evento = eventoRegistrado('cuentas-por-pagar.documento_autorizado', {});

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
  });

  it('si el mes ya cerró, la partida va al primer día abierto con la fecha del hecho aparte', async () => {
    e.periodos.poner(2026, 3, 'cerrado');

    await e.avisar(registrado());

    expect(e.partidasAutomaticas()[0]!.instantanea()).toMatchObject({
      fecha: '2026-04-01',
      fechaDelHecho: '2026-03-10',
      ejercicio: 2026,
      mes: 4,
    });
  });
});

describe('cuando falla una regla', () => {
  it('sin el enlace queda con error, sin partida, y la operación sigue; al enlazar se reprocesa', async () => {
    e.enlaces.quitar('iva_credito_fiscal');
    const evento = registrado();

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    expect(e.partidasAutomaticas()).toHaveLength(0);

    e.enlaces.enlazar('iva_credito_fiscal', e.cuentasDeHechos.iva.id);
    const resultado = await e.reprocesar();

    expect(resultado).toMatchObject({ revisados: 1, contabilizados: 1, conError: 0 });
    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'contabilizado', intentos: 2 });
    expect(e.hechos.de(evento.id)?.errorCodigo ?? null).toBeNull();
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });

  it('una versión que no sabe leer queda con error', async () => {
    const evento = eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(), 1);

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'version_no_soportada' });
  });

  it('el proveedor que ya no existe deja el evento con error y sin partida a medias', async () => {
    const evento = registrado({ proveedorId: 'prov-borrado' });

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'hecho_incompleto' });
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });

  it('el reproceso sin la contabilidad iniciada lo dice', async () => {
    e.inicios.vaciar();

    await expect(e.reprocesar()).rejects.toMatchObject({ codigo: 'contabilidad_sin_iniciar' });
  });
});

describe('cancelar y reversar', () => {
  it('eliminar un documento con el período abierto anula su partida y deja rastro en la auditoría', async () => {
    await e.avisar(registrado());
    const [original] = e.partidasAutomaticas();

    await e.avisar(eliminado('2026-03-20'));

    expect(original!.estado).toBe('anulada');
    expect(e.auditoria.entradas).toContainEqual(
      expect.objectContaining({ recurso: 'contabilidad.partidas', accion: 'anular', registroId: original!.id.valor }),
    );
  });

  it('eliminar algo de un período cerrado es veto: no se hace nada', async () => {
    await e.avisar(registrado());
    e.periodos.poner(2026, 3, 'cerrado');
    const evento = eliminado('2026-04-02');

    await expect(e.avisar(evento)).rejects.toBeInstanceOf(PeriodoContableCerrado);

    expect(e.partidasAutomaticas()).toHaveLength(1);
    expect(e.partidasAutomaticas()[0]!.estado).toBe('contabilizada');
    expect(e.hechos.de(evento.id)).toBeUndefined();
  });

  it('en el reproceso, esa cancelación se vuelve reversa en el primer día abierto', async () => {
    await e.avisar(registrado());
    e.periodos.poner(2026, 3, 'cerrado');
    const evento = eliminado('2026-03-25');
    e.pendientesDelRegistro(evento);

    const resultado = await e.reprocesar();

    expect(resultado.contabilizados).toBe(1);
    const reversa = e.partidasAutomaticas().find((p) => p.instantanea().reversaDeId !== null)!;
    expect(reversa.instantanea()).toMatchObject({ fecha: '2026-04-01', fechaDelHecho: '2026-03-25', total: 112_000 });
    expect(reversa.lineas.map((l) => [l.debe, l.haber])).toEqual([
      [0, 100_000],
      [0, 12_000],
      [112_000, 0],
    ]);
  });

  it('un documento anulado por error de captura en un mes cerrado se reversa sin veto, con el IVA a rectificar si ya se declaró', async () => {
    e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id);
    await e.avisar(registrado());
    e.periodos.poner(2026, 3, 'cerrado');

    await e.avisar(
      eventoRegistrado(
        'libro-de-compras.documento_anulado',
        {
          documentoId: 'doc-1',
          empresaId: 'e',
          destino: 'cuentas-por-pagar',
          fecha: '2026-04-02',
          causa: 'error_de_captura',
          periodoDeclarado: true,
        },
        2,
      ),
    );

    const reversa = e.partidasAutomaticas().find((p) => p.instantanea().reversaDeId !== null)!;
    const cuentas = reversa.lineas.map((l) => l.cuentaId);
    expect(cuentas).toContain(e.cuentasDeHechos.rectificar.id);
    expect(cuentas).not.toContain(e.cuentasDeHechos.iva.id);
  });

  it('si el ejercicio cerró, lo que era resultado de la reversa va a ajustes de ejercicios anteriores', async () => {
    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', e.cuentasDeHechos.reversa.id);
    await e.avisar(registrado());
    e.periodos.poner(2026, 3, 'cerrado');
    e.periodos.poner(2026, 13, 'cerrado');

    await e.avisar(
      eventoRegistrado(
        'libro-de-compras.documento_anulado',
        {
          documentoId: 'doc-1',
          empresaId: 'e',
          destino: 'cuentas-por-pagar',
          fecha: '2026-04-02',
          causa: 'fel_anulada_por_el_emisor',
          periodoDeclarado: false,
        },
        2,
      ),
    );

    const reversa = e.partidasAutomaticas().find((p) => p.instantanea().reversaDeId !== null)!;
    const cuentas = reversa.lineas.map((l) => l.cuentaId);
    expect(cuentas).toContain(e.cuentasDeHechos.reversa.id);
    expect(cuentas).not.toContain(e.cuentasDeHechos.gasto.id);
  });

  it('cancelar algo que nunca se contabilizó no hace nada', async () => {
    const evento = eliminado('2026-03-20');

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
  });
});

describe('una baja que llega antes que su alta', () => {
  it('queda con error y, al reprocesar, se contabiliza el alta y después se anula', async () => {
    const alta = registrado();
    const baja = eliminado('2026-03-20');
    e.pendientesDelRegistro(alta);

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'alta_por_contabilizar' });

    const resultado = await e.reprocesar();

    expect(resultado).toMatchObject({ revisados: 2, contabilizados: 2, conError: 0 });
    expect(e.partidasAutomaticas().map((p) => p.estado)).toEqual(['anulada']);
    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'contabilizado' });
  });

  it('un alta con error por un enlace faltante tampoco se contabiliza ya anulada', async () => {
    e.enlaces.quitar('iva_credito_fiscal');
    await e.avisar(registrado());
    const baja = eliminado('2026-03-20');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'alta_por_contabilizar' });
    e.enlaces.enlazar('iva_credito_fiscal', e.cuentasDeHechos.iva.id);
    await e.reprocesar();
    expect(e.partidasAutomaticas().map((p) => p.estado)).toEqual(['anulada']);
  });

  it('si el alta es anterior al inicio no hay nada que esperar: la baja queda sin partida', async () => {
    e.pendientesDelRegistro(registrado({ fechaEmision: '2025-12-31', fechaDeEfecto: '2025-12-31' }));
    const baja = eliminado('2026-03-20');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'sin_partida' });
  });
});

describe('el candado de contabilizar de la empresa', () => {
  it('se toma al procesar lo que Contabilidad sabe contabilizar y no por eventos ajenos', async () => {
    await e.avisar(eventoRegistrado('bancos.algo_raro', {}));
    expect(e.hechos.candados).toHaveLength(0);

    await e.avisar(registrado());
    expect(e.hechos.candados).toHaveLength(1);

    await e.reprocesar();
    expect(e.hechos.candados).toHaveLength(2);
  });
});
