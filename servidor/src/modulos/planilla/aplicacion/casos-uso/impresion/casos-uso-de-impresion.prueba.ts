import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import {
  ConstanciaSoloDeFiniquito,
  DemasiadosRecibosParaElPdf,
  PlanillaNoImprimible,
} from '../../../dominio/errores-de-impresion.js';
import { PlanillaSinRecibos } from '../../../dominio/errores-de-planilla.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import {
  GeneradorDePdfEnMemoria,
  PoliticaDeImpresionFija,
  POLITICA_POR_OMISION,
  RecibosParaImprimirEnMemoria,
  reciboDePrueba,
} from '../../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../../dto/computo-de-finiquito.dto.js';
import type { EmisionDeConstancia } from '../../puertos/puertos-de-impresion.js';
import type { PlanillaDto } from '../../dto/planilla.dto.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { GenerarConstanciasDeLiquidacion } from './generar-constancias-de-liquidacion.js';
import { GenerarRecibosEnPdf } from './generar-recibos-en-pdf.js';
import { ConsultarReporteDePlanilla, ExportarReporteDePlanilla } from './reporte-de-la-planilla.js';

const operador = operadorDePrueba();
const conMontos = { verMontos: true };
const sinMontos = { verMontos: false };

let estado: PlanillaDto['estado'];
let tipo: PlanillaDto['tipo'];
const computosDelFiniquito: ComputoDeFiniquitoDto[] = [];
let recibos: RecibosParaImprimirEnMemoria;
let generador: GeneradorDePdfEnMemoria;
let politicas: PoliticaDeImpresionFija;
let hojasEscritas: unknown[];
let planillaId: string;
let dependencias: DependenciasDeImpresion;
let auditoria: AuditoriaEnMemoria;
/** Cuántas veces se ha impreso cada recibo; la primera emisión es la de la primera vez. */
let impresiones: Map<string, EmisionDeConstancia>;

const planilla = (): PlanillaDto =>
  ({
    id: planillaId,
    numero: 7,
    anio: 2026,
    grupoDePagoId: '',
    desde: '2026-03-02',
    hasta: '2026-03-08',
    fechaDePago: '2026-03-08',
    estado,
    tipo,
  }) as PlanillaDto;

beforeEach(async () => {
  estado = 'aprobada';
  tipo = 'ordinaria';
  recibos = new RecibosParaImprimirEnMemoria([reciboDePrueba()]);
  generador = new GeneradorDePdfEnMemoria();
  politicas = new PoliticaDeImpresionFija();
  hojasEscritas = [];
  auditoria = new AuditoriaEnMemoria();
  impresiones = new Map();
  const grupos = new GruposDePagoEnMemoria();
  const grupo = GrupoDePago.crear(Identificador.desde(operador.empresaId), {
    codigo: 'G-1',
    nombre: 'Semanal del campo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  await grupos.agregar(grupo);
  planillaId = Identificador.nuevo().valor;
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas: {
      obtener: async () => ({ ...planilla(), grupoDePagoId: grupo.id.valor }),
      listar: async () => [
        { ...planilla(), tipo: 'ordinaria', estado: 'aprobada', numero: 3, desde: '2026-06-01', hasta: '2026-06-30' },
        { ...planilla(), tipo: 'ordinaria', estado: 'borrador', numero: 4, desde: '2026-07-01', hasta: '2026-07-31' },
      ],
    } as never,
    grupos,
    impresion: recibos,
    politicas,
    empresa: { datos: async () => ({ nombre: 'Finca La Esperanza', nit: '1234567-8' }) },
    generador,
    computos: { computosDeFiniquito: async () => computosDelFiniquito },
    auditoria,
    emisiones: {
      registrarImpresion: async (reciboId, versionActual, ordinaria) => {
        const previa = impresiones.get(reciboId);
        const emision = previa
          ? { ...previa, impresiones: previa.impresiones + 1 }
          : { versionDelTexto: versionActual, primeraEmision: '2026-12-10', impresiones: 1, ordinaria };
        impresiones.set(reciboId, emision);
        return emision;
      },
    },
    excel: {
      escribirVarias: async (hojas) => {
        hojasEscritas = hojas;
        return Buffer.from('xlsx');
      },
    },
  };
});

describe('constancia de liquidación en PDF', () => {
  it('solo existe para las planillas de finiquito', async () => {
    await expect(
      new GenerarConstanciasDeLiquidacion(dependencias).ejecutar(operador, { planillaId, vista: conMontos }),
    ).rejects.toThrow(ConstanciaSoloDeFiniquito);
  });

  it('entrega el PDF de un finiquito con el detalle de sus prestaciones y exige ver montos', async () => {
    tipo = 'finiquito';
    const caso = new GenerarConstanciasDeLiquidacion(dependencias);
    const archivo = await caso.ejecutar(operador, { planillaId, vista: conMontos });

    expect(archivo.nombre).toBe('constancias-2026-7.pdf');
    expect(generador.pedidos[0]).toMatchObject({
      planilla: { tipo: 'finiquito' },
      constancia: {
        computos: [],
        ordinarias: [{ numero: 3, anio: 2026, desde: '2026-06-01', hasta: '2026-06-30' }],
      },
    });
    await expect(caso.ejecutar(operador, { planillaId, vista: sinMontos })).rejects.toThrow(MontosSinPermiso);
  });

  it('la primera impresión aprobada es el original y deja su rastro; las siguientes son reimpresión de esa fecha', async () => {
    tipo = 'finiquito';
    const caso = new GenerarConstanciasDeLiquidacion(dependencias);
    const pedir = () => caso.ejecutar(operador, { planillaId, vista: conMontos });

    await pedir();
    await pedir();
    await pedir();

    const [original, segunda, tercera] = generador.pedidos.map((pedido) => pedido.constancia?.emisiones['recibo-1']);
    expect(original).toEqual({ version: 1, reimpresionDe: null, ordinaria: null });
    expect(segunda).toEqual({ version: 1, reimpresionDe: '2026-12-10', ordinaria: null });
    expect(tercera).toEqual({ version: 1, reimpresionDe: '2026-12-10', ordinaria: null });
    expect(auditoria.entradas).toHaveLength(3);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'planilla.constancias',
      registroId: 'recibo-1',
      accion: 'imprimir',
      anterior: { impresion: 1, version: 1 },
    });
    expect(auditoria.entradas[2]?.anterior).toMatchObject({ impresion: 3 });
  });

  it('con la versión congelada la reimpresión usa el texto con que se emitió', async () => {
    tipo = 'finiquito';
    estado = 'pagada';
    const ordinaria = { numero: 2, anio: 2026 };
    impresiones.set('recibo-1', { versionDelTexto: 1, primeraEmision: '2026-01-05', impresiones: 4, ordinaria });

    await new GenerarConstanciasDeLiquidacion(dependencias).ejecutar(operador, { planillaId, vista: conMontos });

    const emitida = generador.pedidos[0]?.constancia?.emisiones['recibo-1'];
    expect(emitida).toEqual({ version: 1, reimpresionDe: '2026-01-05', ordinaria });
    expect(auditoria.entradas).toHaveLength(1);
  });

  it.each(['borrador', 'calculada'] as const)(
    'en %s sale como proyecto: no cuenta como emisión ni deja rastro, ni siquiera impresa varias veces',
    async (estadoDeProyecto) => {
      tipo = 'finiquito';
      estado = estadoDeProyecto;
      const caso = new GenerarConstanciasDeLiquidacion(dependencias);

      await caso.ejecutar(operador, { planillaId, vista: conMontos });
      await caso.ejecutar(operador, { planillaId, vista: conMontos });

      expect(generador.pedidos[1]?.planilla.estado).toBe(estadoDeProyecto);
      expect(generador.pedidos[1]?.constancia?.emisiones).toEqual({});
      expect(auditoria.entradas).toHaveLength(0);
      expect(impresiones.size).toBe(0);
    },
  );
});

describe('recibos en PDF', () => {
  it('entrega el PDF con los datos de la empresa, la planilla y el nombre del grupo', async () => {
    const archivo = await new GenerarRecibosEnPdf(dependencias).ejecutar(operador, { planillaId, vista: conMontos });

    expect(archivo.nombre).toBe('recibo-2026-7-1.pdf');
    expect(archivo.contenido.subarray(0, 4).toString()).toBe('%PDF');
    expect(generador.pedidos[0]).toMatchObject({
      empresa: { nombre: 'Finca La Esperanza' },
      planilla: { numero: 7, grupo: 'Semanal del campo', estado: 'aprobada' },
    });
  });

  it('sin ver montos no imprime nada', async () => {
    await expect(
      new GenerarRecibosEnPdf(dependencias).ejecutar(operador, { planillaId, vista: sinMontos }),
    ).rejects.toThrow(MontosSinPermiso);
    expect(generador.pedidos).toHaveLength(0);
  });

  it('una planilla anulada nunca se imprime', async () => {
    estado = 'anulada';

    await expect(
      new GenerarRecibosEnPdf(dependencias).ejecutar(operador, { planillaId, vista: conMontos }),
    ).rejects.toThrow(PlanillaNoImprimible);
  });

  it('una planilla sin aprobar se imprime salvo que la empresa lo prohíba', async () => {
    estado = 'calculada';
    const caso = new GenerarRecibosEnPdf(dependencias);

    await expect(caso.ejecutar(operador, { planillaId, vista: conMontos })).resolves.toBeDefined();
    politicas.politica = { ...POLITICA_POR_OMISION, permitirSinAprobar: false };
    await expect(caso.ejecutar(operador, { planillaId, vista: conMontos })).rejects.toThrow(PlanillaNoImprimible);
  });

  it('respeta el tope de recibos por solicitud, pero deja pedir uno solo', async () => {
    recibos.recibosGuardados = [
      reciboDePrueba(),
      reciboDePrueba({ id: 'recibo-2', numero: 2, trabajadorId: 'trabajador-2' }),
    ];
    politicas.politica = { ...POLITICA_POR_OMISION, maximoPorSolicitud: 1 };
    const caso = new GenerarRecibosEnPdf(dependencias);

    await expect(caso.ejecutar(operador, { planillaId, vista: conMontos })).rejects.toThrow(DemasiadosRecibosParaElPdf);
    const uno = await caso.ejecutar(operador, { planillaId, vista: conMontos, trabajadorId: 'trabajador-2' });
    expect(uno.nombre).toBe('recibo-2026-7-2.pdf');
    expect(generador.pedidos[0]?.recibos).toHaveLength(1);
  });

  it('sin recibos avisa, y un trabajador sin recibo en la planilla no se encuentra', async () => {
    const caso = new GenerarRecibosEnPdf(dependencias);

    await expect(caso.ejecutar(operador, { planillaId, vista: conMontos, trabajadorId: 'otro' })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    recibos.recibosGuardados = [];
    await expect(caso.ejecutar(operador, { planillaId, vista: conMontos })).rejects.toThrow(PlanillaSinRecibos);
  });
});

describe('reporte de la planilla del período', () => {
  it('arma las filas y los totales y exige ver montos', async () => {
    const reporte = await new ConsultarReporteDePlanilla(dependencias).ejecutar(operador, {
      planillaId,
      vista: conMontos,
    });

    expect(reporte.filas).toHaveLength(1);
    expect(reporte.totales.neto).toBe('523.31');
    await expect(
      new ConsultarReporteDePlanilla(dependencias).ejecutar(operador, { planillaId, vista: sinMontos }),
    ).rejects.toThrow(MontosSinPermiso);
  });

  it('exporta a Excel con el nombre de la planilla', async () => {
    const archivo = await new ExportarReporteDePlanilla(dependencias).ejecutar(operador, {
      planillaId,
      vista: conMontos,
    });

    expect(archivo.nombre).toBe('planilla-2026-7.xlsx');
    expect(hojasEscritas).toHaveLength(2);
  });
});
