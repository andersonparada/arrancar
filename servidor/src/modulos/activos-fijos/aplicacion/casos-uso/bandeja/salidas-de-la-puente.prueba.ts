import { beforeEach, describe, expect, it } from 'vitest';
import {
  CausaDeDescarteRequerida,
  ConceptoDeGastoNoValido,
  ConceptoDeGastoRequerido,
  SalidaSinNadaQueCompletar,
} from '../../../dominio/errores-de-salida.js';
import {
  activoNuevo,
  armarCostos,
  asignacion,
  lineaDePrueba,
  operador,
  type EscenarioDeCostos,
} from '../../../pruebas/escenario-de-costos.soporte.js';
import { AVISO_DE_NOTA_SIN_MARCA } from '../costos/aviso-de-nota-sin-marca.js';
import { AVISO_DE_DESCARTE, AVISO_DE_NOTA_DE_FACTURA_CAPITALIZADA } from './descartar-linea.js';

const INICIO = { fecha: '2026-06-01', aperturaArmadaEn: null };
let e: EscenarioDeCostos;

beforeEach(async () => {
  e = await armarCostos();
  e.inicioContable.actual = INICIO;
});

const sembrar = (cambios: Parameters<typeof lineaDePrueba>[0] = {}) => {
  const linea = lineaDePrueba(cambios);
  e.lineas.sembrar(linea);
  return linea;
};

const descartar = (lineaId: string, extra: { conceptoDeGastoId?: string; causa?: 'gasto' } = {}) =>
  e.descartar.ejecutar(operador, { lineaId, motivo: 'Gasto', ...extra });

const nombres = () => e.publicador.publicados.map((evento) => evento.nombre);

describe('descartar con Contabilidad activa', () => {
  it('pide el concepto de gasto, que sea de los ofrecidos, y publica la salida con su costo', async () => {
    const linea = sembrar({ ivaNoAcreditableCentavos: 1_200 });

    await expect(descartar(linea.lineaId)).rejects.toBeInstanceOf(ConceptoDeGastoRequerido);
    await expect(descartar(linea.lineaId, { conceptoDeGastoId: 'otro' })).rejects.toBeInstanceOf(
      ConceptoDeGastoNoValido,
    );
    await descartar(linea.lineaId, { conceptoDeGastoId: 'gasto-1' });

    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      lineaId: linea.lineaId,
      conceptoDeGastoId: 'gasto-1',
      causa: null,
      enPuente: true,
      costoCentavos: 100_000,
      ivaNoAcreditableCentavos: 1_200,
      descartadaEn: null,
    });
  });

  it('en una compra anterior al inicio pide además la causa', async () => {
    e.dependencias.cargaInicial.estado = { fechaDeInicio: '2026-12-01', cerrada: false };
    const linea = sembrar();

    await expect(descartar(linea.lineaId, { conceptoDeGastoId: 'gasto-1' })).rejects.toBeInstanceOf(
      CausaDeDescarteRequerida,
    );
  });

  it('una nota marcada cuya factura ya está en un activo avisa', async () => {
    const nota = sembrar({ tipoDeDocumento: 'nota_de_credito', facturaCapitalizada: true });

    const { avisos } = await descartar(nota.lineaId, { conceptoDeGastoId: 'gasto-1' });

    expect(avisos).toEqual([AVISO_DE_DESCARTE, AVISO_DE_NOTA_DE_FACTURA_CAPITALIZADA]);
  });
});

describe('devolver y completar', () => {
  it('devolver publica el regreso solo si la salida había llegado a Contabilidad', async () => {
    const linea = sembrar();
    await descartar(linea.lineaId, { conceptoDeGastoId: 'gasto-1' });
    await e.devolver.ejecutar(operador, linea.lineaId);
    await descartar(linea.lineaId, { conceptoDeGastoId: 'gasto-1' });
    [...e.descartes.registros.values()].at(-1)!.eventoPublicado = false;
    await e.devolver.ejecutar(operador, linea.lineaId);

    expect(nombres()).toEqual([
      'activos-fijos.linea_descartada',
      'activos-fijos.linea_devuelta',
      'activos-fijos.linea_descartada',
    ]);
  });

  it('completa el concepto que faltaba y no cambia el que ya está', async () => {
    e.inicioContable.actual = null;
    const linea = sembrar();
    await descartar(linea.lineaId);
    const descarteId = [...e.descartes.registros.keys()][0]!;
    e.inicioContable.actual = INICIO;

    await e.completar.ejecutar(operador, { descarteId, conceptoDeGastoId: 'gasto-1' });

    expect(nombres().at(-1)).toBe('activos-fijos.concepto_de_gasto_completado');
    expect(e.auditoria.entradas.at(-1)).toMatchObject({ accion: 'corregir', recurso: 'activos-fijos.bandeja' });
    await expect(e.completar.ejecutar(operador, { descarteId, conceptoDeGastoId: 'gasto-1' })).rejects.toBeInstanceOf(
      SalidaSinNadaQueCompletar,
    );
  });

  it('un descarte anterior publica su salida con la fecha en que se descartó', async () => {
    const linea = sembrar();
    await descartar(linea.lineaId, { conceptoDeGastoId: 'gasto-1' });
    const [descarte] = [...e.descartes.registros.values()];
    Object.assign(descarte!, { eventoPublicado: false, conceptoDeGastoId: null });

    await e.completar.ejecutar(operador, { descarteId: descarte!.id, conceptoDeGastoId: 'gasto-1' });

    expect(e.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'activos-fijos.linea_descartada',
      datos: { descartadaEn: descarte!.descartadaEn.toISOString() },
    });
  });
});

describe('el concepto de un bien de control', () => {
  const aBienDeControl = (lineaId: string, conceptoDeGastoId: string | null) =>
    e.capitalizar.ejecutar(operador, {
      asignaciones: [
        asignacion(lineaId, 100_000, {
          activoNuevo: activoNuevo(e.claseId, { tipoDeRegistro: 'bien_de_control' }),
          conceptoDeGastoId,
        }),
      ],
    });

  it('se pide al capitalizar y viaja en el costo', async () => {
    const linea = sembrar();

    await expect(aBienDeControl(linea.lineaId, null)).rejects.toBeInstanceOf(ConceptoDeGastoRequerido);
    await aBienDeControl(linea.lineaId, 'gasto-1');

    expect(e.publicador.publicados[0]!.datos).toMatchObject({ costos: [{ conceptoDeGastoId: 'gasto-1' }] });
  });

  it('una nota sin marca no lo pide y avisa que rebajó el gasto', async () => {
    const factura = sembrar();
    await aBienDeControl(factura.lineaId, 'gasto-1');
    const { activoId } = e.publicador.publicados[0]!.datos as { activoId: string };
    const nota = sembrar({ tipoDeDocumento: 'nota_de_credito', esActivoFijo: false, facturaCapitalizada: true });

    const resultado = await e.capitalizar.ejecutar(operador, {
      asignaciones: [asignacion(nota.lineaId, -50_000, { activoId })],
    });

    expect(resultado.avisos).toEqual([AVISO_DE_NOTA_SIN_MARCA]);
  });
});
