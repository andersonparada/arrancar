/**
 * El motor de hechos con un recálculo que toca varios documentos (§CT-INV-b.11): los anulados se quitan partida por
 * partida, las accesorias se reconocen volviendo a planear su evento y el aviso queda en el hecho.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  compra,
  deInventarios,
  devolucion,
  marca,
  notaDeCredito,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { BuscadorDelOrigen } from './buscador-del-origen.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
});

const diferencia = (documentoId: string) => ({
  movimientoId: `m-${documentoId}`,
  documentoId,
  clase: 'salida_por_consumo',
  fecha: '2026-03-10',
  tipoDeInventario: 'mercaderia',
  destino: 'gasto',
  causa: null,
  conSoporte: null,
  conceptoDeGastoId: 'concepto-1',
  localidadId: null,
  departamentoId: null,
  activoFijoId: null,
  moduloDeOrigen: null,
  diferenciaCentavos: 500,
  residuoCentavos: 0,
});

const recalculo = (documentos: string[]) =>
  deInventarios('costo_recalculado', {
    documentoId: 'causa',
    fecha: '2026-03-12',
    recalculoId: 'r',
    ajusteDeLoSalido: 'segun_destino',
    diferencias: documentos.map(diferencia),
    repartos: [],
    arrastres: [],
  });

const anulacion = (documentoId: string) => deInventarios('documento_anulado', { documentoId, fecha: '2026-03-10' });

const origenes = () => e.partidasAutomaticas().map((p) => p.instantanea().origenDocumentoId);

describe('un recálculo que toca tres documentos', () => {
  it('hace una partida por documento, con números seguidos; anular uno deshace solo lo suyo', async () => {
    await e.avisar(recalculo(['a', 'b', 'c']));
    const numeros = e.partidasAutomaticas().map((p) => p.instantanea().numero!);
    await e.avisar(anulacion('b'));

    expect(numeros).toEqual([numeros[0]!, numeros[0]! + 1, numeros[0]! + 2]);
    expect(e.saldo('inventario')).toBe(-1_000);
  });

  it('el recálculo que llega con uno ya anulado solo asienta los demás', async () => {
    await e.avisar(anulacion('b'));
    await e.avisar(recalculo(['a', 'b', 'c']));

    expect(origenes()).toEqual(['a', 'c']);
  });

  it('con todos anulados queda sin partida y dice por qué', async () => {
    const evento = recalculo(['a']);
    await e.avisar(anulacion('a'));
    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({
      estado: 'sin_partida',
      errorDetalle: 'El documento ya está anulado.',
    });
  });

  it('reprocesar no lo duplica', async () => {
    await e.avisar(recalculo(['a', 'b']));
    await e.reprocesar();

    expect(origenes()).toEqual(['a', 'b']);
  });
});

describe('la nota de un ejercicio anterior', () => {
  const devolver = async (fecha: string) => {
    const evento = devolucion({}, fecha);
    await e.avisar(compra([{ enPuente: false }]), notaDeCredito({ enPuente: false }), evento);
    return e.hechos.avisos.get(evento.id);
  };

  it('deja el aviso en el hecho', async () => {
    expect(await devolver('2027-01-20')).toBe('nota_de_ejercicio_anterior');
  });

  it('del mismo año no avisa y abona el gasto, como siempre', async () => {
    expect(await devolver('2026-03-20')).toBeUndefined();
    expect(e.partidasAutomaticas()).toHaveLength(3);
    expect(e.saldo('ajustes_de_ejercicios_anteriores')).toBe(0);
  });

  it('carga ajustes de ejercicios anteriores, también el IVA no acreditable, y no el gasto', async () => {
    const enPuente = { enPuente: false, ivaNoAcreditable: 12_000 };
    await e.avisar(compra([enPuente]), notaDeCredito(enPuente));
    const antes = [e.saldo('gasto_por_concepto'), e.saldo('iva_no_acreditable')];

    await e.avisar(devolucion({ ivaNoAcreditableCentavos: 12_000 }, '2027-01-20'));

    expect(e.saldo('ajustes_de_ejercicios_anteriores')).toBe(100_000);
    expect([e.saldo('gasto_por_concepto'), e.saldo('iva_no_acreditable')]).toEqual(antes);
    expect(e.saldo('inventario')).toBe(-100_000);
  });

  it('anular la devolución deja ajustes en cero', async () => {
    await devolver('2027-01-20');
    await e.avisar(anulacion('devolucion-1'));

    expect(e.saldo('ajustes_de_ejercicios_anteriores')).toBe(0);
    expect(e.saldo('inventario')).toBe(0);
  });
});

describe('las accesorias de un origen', () => {
  it('se reconocen al volver a planear su evento: no son el alta del documento', async () => {
    const alta = deInventarios('entrada_registrada', {
      documentoId: 'a',
      fecha: '2026-03-10',
      causa: 'compra_sin_factura',
      renglones: [{ tipoDeInventario: 'mercaderia', costoCentavos: 100 }],
    });
    const despues = recalculo(['a']);
    await e.avisar(alta);
    await e.avisar(despues);

    const buscador = new BuscadorDelOrigen({
      origenes: {
        vigentesDe: async () => e.partidasAutomaticas(),
        vigentesDeVarios: async () => [],
        tuvoPartidaAnulada: async () => false,
      },
      pendientes: {
        porIds: async () => [alta, despues],
        conDato: async () => [],
        deDocumento: async () => [],
      } as never,
      catalogo: catalogoDeReglasDeContabilizacion(),
    });
    const contexto = {
      fechaDeInicio: '2026-01-01',
      inicioDeLaEmpresa: null,
      aperturaArmadaEn: null,
      ejerciciosCerrados: new Set<number>(),
      comisionesConFactura: 'por_libro_de_compras' as const,
      ajusteDeLoSalido: 'segun_destino' as const,
    };
    const partidas = await buscador.partidas(
      {
        origen: { modulo: 'inventarios.documentos', documentoId: 'a' },
        ejercicioAnterior: [],
        recogidoPorLaApertura: [],
      },
      { evento: despues, contexto },
    );

    expect(e.partidasAutomaticas()).toHaveLength(2);
    expect(partidas?.principales.map((p) => p.instantanea().hechoEventoId)).toEqual([alta.id]);
  });
});

describe('una marca de inventario de una versión que no se conoce', () => {
  it('queda con error y sin partida', async () => {
    const evento = { ...marca(false, '2026-04-01'), version: 2 };

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'version_no_soportada' });
    expect(e.partidasAutomaticas()).toEqual([]);
  });
});
