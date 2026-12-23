import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { HistorialFiscalEnMemoria } from '../../../pruebas/vecinos-de-ventas-en-memoria.soporte.js';
import {
  ConsultasDelLibroEnMemoria,
  documentoDelLibro,
  DocumentosEnMemoria,
  EmisionesEnMemoria,
  FoliacionEnMemoria,
  GeneradorDePdfEnMemoria,
  IdentidadEnMemoria,
} from '../../../pruebas/dobles-del-libro.soporte.js';
import { AVISO_DEL_100_DEL_LIMITE } from '../../../dominio/libro/limite-del-pequeno-contribuyente.js';
import {
  EmisionSinCambios,
  FolioMenorQueLoEmitido,
  LibroAuxiliarSinFolios,
  MotivoDeEmisionObligatorio,
} from '../../errores-de-emision.js';
import { ConsultarLibro } from './consultar-libro.js';
import { CorregirUltimoFolio } from './corregir-ultimo-folio.js';
import { EmitirLibroFoliado } from './emitir-libro-foliado.js';
import { MesDeAplicacionEnMemoria } from '../../../pruebas/dobles-de-retenciones.soporte.js';
import { ResponderCifrasDeLaDeclaracion } from './responder-cifras-de-la-declaracion.js';

const operador = operadorDePrueba();
const PERIODO = '2026-11-01';

let consultas: ConsultasDelLibroEnMemoria;
let emisiones: EmisionesEnMemoria;
let foliacion: FoliacionEnMemoria;
let generador: GeneradorDePdfEnMemoria;
let documentos: DocumentosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let historial: HistorialFiscalEnMemoria;

beforeEach(() => {
  consultas = new ConsultasDelLibroEnMemoria();
  emisiones = new EmisionesEnMemoria();
  foliacion = new FoliacionEnMemoria();
  generador = new GeneradorDePdfEnMemoria();
  documentos = new DocumentosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  historial = new HistorialFiscalEnMemoria();
});

const emitir = () =>
  new EmitirLibroFoliado({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas,
    identidad: new IdentidadEnMemoria(),
    historial,
    emisiones,
    foliacion,
    generador,
    documentos: documentos.asProtegidos(generador),
    auditoria,
  });

describe('emitir el libro con folios', () => {
  it('gasta las hojas del libro y deja el último folio al día', async () => {
    foliacion.ultimo = 10;
    consultas.documentos = [documentoDelLibro(), documentoDelLibro()];

    const emision = await emitir().ejecutar(operador, { periodo: '2026-11' });

    expect(emision).toMatchObject({ folioDesde: 11, folioHasta: 12, paginas: 2, tipoDeLibro: 'general' });
    expect(foliacion.ultimo).toBe(12);
    expect(generador.pedidos[0]).toMatchObject({ primerFolio: 11, titulo: 'Libro de ventas y servicios prestados' });
    expect(documentos.guardados[0]!.recursoDueno).toBe('libro-de-ventas.emisiones-del-libro');
  });

  it('con los mismos datos ofrece la copia y no gasta folios', async () => {
    consultas.documentos = [documentoDelLibro()];
    await emitir().ejecutar(operador, { periodo: '2026-11' });

    await expect(emitir().ejecutar(operador, { periodo: '2026-11', motivo: 'otra vez' })).rejects.toThrow(
      EmisionSinCambios,
    );
    expect(foliacion.ultimo).toBe(2);
  });

  it('un período ya emitido con datos distintos pide el motivo', async () => {
    consultas.documentos = [documentoDelLibro()];
    await emitir().ejecutar(operador, { periodo: '2026-11' });
    consultas.documentos = [...consultas.documentos, documentoDelLibro()];

    await expect(emitir().ejecutar(operador, { periodo: '2026-11' })).rejects.toThrow(MotivoDeEmisionObligatorio);
    const nueva = await emitir().ejecutar(operador, { periodo: '2026-11', motivo: 'Se agregó una factura' });
    expect(nueva).toMatchObject({ folioDesde: 3, folioHasta: 4 });
  });

  it('anular un documento cambia la huella aunque sus montos queden en cero', async () => {
    const factura = documentoDelLibro();
    consultas.documentos = [factura];
    await emitir().ejecutar(operador, { periodo: '2026-11' });
    consultas.documentos = [{ ...factura, estado: 'anulado', causaDeAnulacion: 'fel_anulada_en_la_sat' }];

    await expect(emitir().ejecutar(operador, { periodo: '2026-11' })).rejects.toThrow(MotivoDeEmisionObligatorio);
  });

  it('el título sale del régimen del mes', async () => {
    consultas.documentos = [documentoDelLibro({ regimenIvaDeLaEmpresa: 'no_afiliado' })];

    const emision = await emitir().ejecutar(operador, { periodo: '2026-11' });

    expect(emision.tipoDeLibro).toBe('de_ingresos');
    expect(generador.pedidos[0]!.titulo).toBe('Libro de ingresos (no afiliado al IVA)');
  });

  it.each(['primario_pecuario', 'pequeno_contribuyente'] as const)(
    'el libro de %s es un auxiliar: no se emite ni gasta folios',
    async (regimen) => {
      foliacion.ultimo = 10;
      consultas.documentos = [documentoDelLibro({ regimenIvaDeLaEmpresa: regimen })];

      await expect(emitir().ejecutar(operador, { periodo: '2026-11' })).rejects.toThrow(LibroAuxiliarSinFolios);

      expect(foliacion.ultimo).toBe(10);
      expect(emisiones.guardadas).toHaveLength(0);
      expect(generador.pedidos).toHaveLength(0);
    },
  );
});

describe('corregir el último folio', () => {
  const corregir = () =>
    new CorregirUltimoFolio({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), emisiones, foliacion, auditoria });

  it('no baja del mayor folio emitido y deja rastro del valor anterior', async () => {
    consultas.documentos = [documentoDelLibro()];
    await emitir().ejecutar(operador, { periodo: '2026-11' });

    await expect(corregir().ejecutar(operador, { ultimoFolio: 1, motivo: 'x' })).rejects.toThrow(
      FolioMenorQueLoEmitido,
    );
    await corregir().ejecutar(operador, { ultimoFolio: 50, motivo: 'Vienen de hojas ya usadas' });

    expect(auditoria.acciones()).toEqual(['libro-de-ventas.foliacion-del-libro:corregir']);
    expect(auditoria.entradas[0]!.anterior).toEqual({ ultimoFolio: 2 });
    expect(foliacion.ultimo).toBe(50);
  });
});

describe('cifras para la declaración (respuesta al mediador)', () => {
  const mesDeAplicacion = new MesDeAplicacionEnMemoria();
  const responder = (inicio: string | null) =>
    new ResponderCifrasDeLaDeclaracion({
      consultas,
      datosDeLaEmpresa: { nit: async () => null, fechaDeInicio: async () => inicio },
      mesDeAplicacion,
    });
  const valores = (r: Awaited<ReturnType<ReturnType<typeof responder>['ejecutar']>>) =>
    Object.fromEntries(r!.cifras.map((c) => [c.clave, c.valor]));

  it('18: con los privados en el mes de la factura avisa las constancias por pedir; con la constancia, no', async () => {
    consultas.porPedir = { documentos: 3, montoCentavos: 54_000 };
    mesDeAplicacion.reglas.privados = 'factura';
    const conFactura = await responder(null).ejecutar(operador, PERIODO);
    mesDeAplicacion.reglas.privados = 'constancia';
    const conConstancia = await responder(null).ejecutar(operador, PERIODO);

    expect(conFactura!.avisos).toEqual([
      {
        codigo: 'constancias_por_pedir',
        cantidad: 3,
        mensaje:
          'Faltan las constancias de 3 facturas de noviembre (Q540.00 retenidos). Pídalas antes de declarar: sin la constancia no se restan.',
      },
    ]);
    expect(conConstancia!.avisos).toEqual([]);
  });

  it('con una sola factura, el aviso va en singular', async () => {
    consultas.porPedir = { documentos: 1, montoCentavos: 18_000 };
    mesDeAplicacion.reglas.privados = 'factura';

    const respuesta = await responder(null).ejecutar(operador, PERIODO);

    expect(respuesta!.avisos![0]!.mensaje).toBe(
      'Falta la constancia de 1 factura de noviembre (Q180.00 retenidos). Pídala antes de declarar: sin la constancia no se resta.',
    );
  });

  it('un mes sin ventas con el módulo en uso responde 0.00, nunca vacío', async () => {
    const respuesta = await responder('2026-01-01').ejecutar(operador, PERIODO);

    expect(respuesta).toMatchObject({ modulo: 'libro-de-ventas', clave: 'ventas' });
    expect(valores(respuesta)).toMatchObject({ debito: '0.00', retenciones_de_iva: '0.00', ingresos: '0.00' });
  });

  it('un mes anterior a la fecha de inicio no se puede saber: null', async () => {
    expect(await responder('2026-12-01').ejecutar(operador, PERIODO)).toBeNull();
    expect(await responder('2026-11-15').ejecutar(operador, PERIODO)).not.toBeNull();
  });

  it('responde el débito y las retenciones con constancia del mes', async () => {
    consultas.documentos = [documentoDelLibro()];
    consultas.retencionesDeIva = 4_500;

    const cifras = valores(await responder(null).ejecutar(operador, PERIODO));

    expect(cifras).toMatchObject({ debito: '120.00', ingresos: '1000.00', retenciones_de_iva: '45.00' });
  });
});

describe('avisos del libro', () => {
  const consultar = () =>
    new ConsultarLibro({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      consultas,
      identidad: new IdentidadEnMemoria(),
      historial,
      limites: { porAnio: async () => ({ '2026': 5_000 }) },
      datosDeLaEmpresa: { nit: async () => null, fechaDeInicio: async () => '2026-11-15' },
    });

  it('avisa del mes incompleto y, en el pequeño contribuyente, del límite anual', async () => {
    consultas.documentos = [documentoDelLibro({ regimenIvaDeLaEmpresa: 'pequeno_contribuyente' })];
    consultas.ventasDelAnio = 600_000;

    const libro = await consultar().ejecutar(operador, '2026-11');

    expect(libro.tipoDeLibro).toBe('de_ingresos');
    expect(libro.avisos).toHaveLength(2);
    expect(libro.avisos).toContain(AVISO_DEL_100_DEL_LIMITE);
  });

  it('en el régimen general no hay aviso de límite', async () => {
    consultas.documentos = [documentoDelLibro()];
    consultas.ventasDelAnio = 600_000;

    const libro = await consultar().ejecutar(operador, '2026-11');

    expect(libro.avisos).not.toContain(AVISO_DEL_100_DEL_LIMITE);
    expect(libro.resumen.debitoFiscalDelPeriodo).toBe('120.00');
  });
});
