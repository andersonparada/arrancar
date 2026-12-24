/**
 * La lista de salidas obligadas del rótulo del embargo (§31.3): quien ve montos pero no embargos nunca recibe «alimentos»
 * ni el concepto del embargo de alimentos. Cada salida nueva que lleve líneas de recibo se suma aquí.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { lineasDelEvento, type LineaParaElEvento } from '../../../dominio/eventos-de-planilla.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import {
  GeneradorDePdfEnMemoria,
  PoliticaDeImpresionFija,
  POLITICA_POR_OMISION,
  RecibosParaImprimirEnMemoria,
  lineaDePrueba,
  reciboDePrueba,
} from '../../../pruebas/dobles-de-impresion.js';
import { armarBoleta } from '../../impresion/boleta-de-pago.js';
import { hojasDelReporte } from '../../impresion/hojas-del-reporte.js';
import { proyectarMontosDeRecibo } from '../../dto/recibo.dto.js';
import { conEmbargosGenericos } from '../../dto/rotulo-de-embargos.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { GenerarRecibosEnPdf } from './generar-recibos-en-pdf.js';
import { ConsultarReporteDePlanilla } from './reporte-de-la-planilla.js';

const operador = operadorDePrueba();
const ID_DE_ALIMENTOS = 'concepto-alimentos';

const alimentos = () =>
  lineaDePrueba({
    id: 'linea-embargo-1',
    conceptoId: ID_DE_ALIMENTOS,
    codigo: 'EMB_ALIMENTOS',
    tipo: 'descuento',
    naturaleza: 'embargo_alimentos',
    cantidad: null,
    valor: null,
    monto: '50.00',
    descuentoProgramadoId: 'descuento-1',
    nombreDelConcepto: 'Embargo por alimentos',
    ordenEnRecibo: 120,
  });

const comun = () =>
  lineaDePrueba({
    id: 'linea-comun',
    conceptoId: 'concepto-judicial',
    codigo: 'EMB_JUDICIAL',
    tipo: 'descuento',
    naturaleza: 'embargo_judicial',
    cantidad: null,
    valor: null,
    monto: '20.00',
    nombreDelConcepto: 'Embargo judicial',
    ordenEnRecibo: 110,
  });

const conEmbargos = () =>
  reciboDePrueba({
    lineas: [lineaDePrueba(), alimentos(), comun()],
    avisos: [
      'embargo_sin_margen',
      'indemnizacion_no_embargable',
      'embargo_sin_minimo_conocido',
      'jornada_supuesta_en_el_piso',
    ].map((codigo) => ({ codigo, detalle: 'descuento-1' })),
  });

/** Nada de lo que ve quien no ve embargos puede contener esto. */
function sinRastroDeAlimentos(salida: unknown): void {
  const texto = JSON.stringify(salida);
  expect(texto).not.toMatch(/alimentos/i);
  expect(texto).not.toContain(ID_DE_ALIMENTOS);
  expect(texto).not.toContain('descuento-1');
  expect(texto).not.toMatch(/indemnizacion_no|sin_minimo|jornada_supuesta/);
}

let dependencias: DependenciasDeImpresion;
let generador: GeneradorDePdfEnMemoria;
let politicas: PoliticaDeImpresionFija;

beforeEach(async () => {
  generador = new GeneradorDePdfEnMemoria();
  politicas = new PoliticaDeImpresionFija();
  const grupos = new GruposDePagoEnMemoria();
  const grupo = GrupoDePago.crear(Identificador.desde(operador.empresaId), {
    codigo: 'G-1',
    nombre: 'Semanal',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  await grupos.agregar(grupo);
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas: {
      obtener: async () => ({
        numero: 1,
        anio: 2026,
        estado: 'aprobada',
        grupoDePagoId: grupo.id.valor,
        desde: '2026-03-02',
        hasta: '2026-03-08',
        fechaDePago: '2026-03-08',
      }),
    } as never,
    grupos,
    impresion: new RecibosParaImprimirEnMemoria([conEmbargos()]),
    politicas,
    empresa: { datos: async () => ({ nombre: 'Finca', nit: null }) },
    generador,
    excel: { escribirVarias: async () => Buffer.from('xlsx') },
    computos: { computosDeFiniquito: async () => [] },
    auditoria: new AuditoriaEnMemoria(),
    emisiones: { registrarImpresion: async () => Promise.reject(new Error('Un recibo no cuenta emisiones.')) },
  };
});

describe('salidas de un recibo con embargo de alimentos, sin planilla.embargos.ver', () => {
  it('el recibo de la API', () => {
    const recibo = proyectarMontosDeRecibo(conEmbargos(), { verMontos: true, verEmbargos: false });

    sinRastroDeAlimentos(recibo);
    expect(recibo.lineas.filter((l) => l.naturaleza === 'embargo_judicial')).toHaveLength(2);
  });

  it('una vista que no dice nada de embargos tampoco los muestra', () => {
    sinRastroDeAlimentos(proyectarMontosDeRecibo(conEmbargos(), { verMontos: true }));
  });

  it('el PDF de recibos (la boleta que se entrega) con el rótulo genérico, aunque la empresa elija «concepto»', async () => {
    politicas.politica = { ...POLITICA_POR_OMISION, rotuloDeEmbargos: 'concepto' };
    const vista = { verMontos: true, verEmbargos: false };

    await new GenerarRecibosEnPdf(dependencias).ejecutar(operador, { planillaId: 'p', vista });

    const [pedido] = generador.pedidos;
    sinRastroDeAlimentos(pedido!.recibos);
    sinRastroDeAlimentos(armarBoleta(pedido!.recibos[0]!, { mostrarAportesPatronales: false }));
  });

  it('el reporte de la planilla y su Excel juntan los embargos en una columna con la suma', async () => {
    const vista = { verMontos: true, verEmbargos: false };

    const reporte = await new ConsultarReporteDePlanilla(dependencias).ejecutar(operador, { planillaId: 'p', vista });

    sinRastroDeAlimentos(reporte);
    sinRastroDeAlimentos(hojasDelReporte(reporte));
    const embargos = reporte.columnas.filter((c) => c.nombre === 'Embargos judiciales');
    expect(embargos).toHaveLength(1);
    expect(reporte.filas[0]!.montos[embargos[0]!.conceptoId]).toBe('70.00');
    expect(reporte.totales.montos[embargos[0]!.conceptoId]).toBe('70.00');
  });

  it('los eventos planilla.* informan el embargo de alimentos como judicial', () => {
    const fila = (cambios: Partial<LineaParaElEvento>): LineaParaElEvento => ({
      trabajadorId: 't',
      terceroId: 'te',
      relacionId: 'r',
      cotizaIgss: true,
      conceptoId: 'c',
      tipo: 'descuento',
      naturaleza: 'embargo_alimentos',
      destino: 'produccion',
      localidadId: 'l',
      monto: 5_000,
      beneficiarioTerceroId: null,
      descuentoId: 'orden-1',
      claseDeDescuento: null,
      referenciaDeEmbargo: 'EMB-0000000A',
      ...cambios,
    });

    const lineas = lineasDelEvento(
      [fila({}), fila({ conceptoId: 'otro', naturaleza: 'embargo_judicial', descuentoId: 'orden-2' })],
      {
        detalleDeProvisiones: 'por_trabajador',
        cargos: new Map(),
      },
    );

    expect(lineas.map((l) => l.naturaleza)).toEqual(['embargo_judicial', 'embargo_judicial']);
  });
});

describe('con planilla.embargos.ver', () => {
  it('el PDF muestra el concepto solo si la empresa eligió «concepto»', async () => {
    const vista = { verMontos: true, verEmbargos: true };
    const generar = () => new GenerarRecibosEnPdf(dependencias).ejecutar(operador, { planillaId: 'p', vista });

    await generar();
    politicas.politica = { ...POLITICA_POR_OMISION, rotuloDeEmbargos: 'concepto' };
    await generar();

    expect(JSON.stringify(generador.pedidos[0]!.recibos)).not.toMatch(/alimentos/i);
    expect(JSON.stringify(generador.pedidos[1]!.recibos)).toContain('Embargo por alimentos');
  });

  it('el reporte muestra cada embargo en su columna', async () => {
    const vista = { verMontos: true, verEmbargos: true };

    const reporte = await new ConsultarReporteDePlanilla(dependencias).ejecutar(operador, { planillaId: 'p', vista });

    expect(reporte.columnas.map((c) => c.nombre)).toContain('Embargo por alimentos');
  });
});

describe('la regla única', () => {
  it('no cambia lo que no es un embargo y es idempotente', () => {
    const recibo = conEmbargosGenericos(conEmbargos());

    expect(recibo.lineas[0]).toEqual(conEmbargos().lineas[0]);
    expect(conEmbargosGenericos(recibo)).toEqual(recibo);
  });
});
