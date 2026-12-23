import { beforeEach, describe, expect, it } from 'vitest';
import { ActivoInvalido } from '../../../dominio/errores-de-activo.js';
import { LineaNoCapitalizable } from '../../../dominio/errores-de-costo.js';
import { RelojFijo, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CargaInicialDePrueba } from '../../../pruebas/dobles-de-activos.js';
import { UmbralFijo } from '../../../pruebas/dobles-de-costos.js';
import {
  activoNuevo,
  armarCostos,
  asignacion,
  lineaDePrueba,
  operador,
  type EscenarioDeCostos,
} from '../../../pruebas/escenario-de-costos.soporte.js';
import type { FiltrosDeDescartadas } from '../../dto/descartadas.dto.js';
import type { FilaDeBandeja } from '../../puertos/consultas-bandeja.js';
import { ListarBandeja } from './listar-bandeja.js';
import { DESCARTADAS_POR_PAGINA, ListarDescartadas } from './listar-descartadas.js';

let e: EscenarioDeCostos;

beforeEach(async () => {
  e = await armarCostos();
});

/** La compra de diciembre de una empresa que empieza el 1 de enero de 2026. */
const compraAnterior = () => {
  const linea = lineaDePrueba({ fechaEmision: '2025-12-10' });
  e.lineas.sembrar(linea);
  return linea;
};

const capitalizar = (lineaId: string, cambios: Parameters<typeof activoNuevo>[1] = {}) =>
  e.capitalizar.ejecutar(operador, {
    asignaciones: [asignacion(lineaId, 100_000, { activoNuevo: activoNuevo(e.claseId, cambios) })],
  });

const activoCreado = () => [...e.activos.registros.values()][0]!.instantanea();

describe('capitalizar una compra anterior al inicio de la empresa', () => {
  it('el activo nuevo nace en construcción con la fecha de la factura', async () => {
    await capitalizar(compraAnterior().lineaId);

    expect(activoCreado()).toMatchObject({ fechaDeAdquisicion: '2025-12-10', fechaDeInicioDeUso: null });
  });

  it('el bien de control se usa desde el inicio de la empresa', async () => {
    await capitalizar(compraAnterior().lineaId, { tipoDeRegistro: 'bien_de_control' });

    expect(activoCreado()).toMatchObject({ fechaDeAdquisicion: '2025-12-10', fechaDeInicioDeUso: '2026-01-01' });
  });

  it('una compra del libro no es un saldo inicial', async () => {
    const intento = capitalizar(compraAnterior().lineaId, { origen: 'saldo_inicial' });

    await expect(intento).rejects.toBeInstanceOf(ActivoInvalido);
    expect(e.activos.registros.size).toBe(0);
  });
});

describe('devolver una línea descartada', () => {
  it('con el documento anulado no hay nada que devolver', async () => {
    const linea = lineaDePrueba();
    e.lineas.sembrar(linea);
    await e.descartar.ejecutar(operador, { lineaId: linea.lineaId, motivo: 'Gasto' });
    e.lineas.sembrar({ ...linea, documentoVigente: false });

    await expect(e.devolver.ejecutar(operador, linea.lineaId)).rejects.toBeInstanceOf(LineaNoCapitalizable);
    expect(await e.descartes.vigente(linea.lineaId)).not.toBeNull();
  });
});

const filaDeNota = (cambios: Partial<FilaDeBandeja>): FilaDeBandeja => ({
  lineaId: crypto.randomUUID(),
  documentoId: crypto.randomUUID(),
  numeroDeLinea: 1,
  tipoDeDocumento: 'nota_de_credito',
  documento: 'N-1',
  fechaEmision: '2025-12-12',
  proveedorNombre: 'Agro S.A.',
  conceptoId: crypto.randomUUID(),
  conceptoNombre: 'Maquinaria',
  descripcion: null,
  tipoDeLinea: 'bien',
  esActivoFijo: false,
  costoCentavos: -100_000,
  capitalizadoCentavos: 0,
  claseSugeridaId: null,
  claseSugeridaNombre: null,
  activoSugeridoId: null,
  activoSugeridoCodigo: null,
  ...cambios,
});

describe('la bandeja dice desde cuándo se aplica una nota sin marca', () => {
  const listar = (filas: FilaDeBandeja[]) =>
    new ListarBandeja({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      bandeja: { listar: async () => filas },
      umbral: new UmbralFijo(),
      cargaInicial: new CargaInicialDePrueba({ fechaDeInicio: '2026-01-01', cerrada: false }),
      reloj: new RelojFijo('2025-12-20'),
    }).ejecutar(operador);

  it('solo en la nota sin marca que no llega a su fecha de efecto', async () => {
    const filas = [filaDeNota({}), filaDeNota({ esActivoFijo: true }), filaDeNota({ tipoDeDocumento: 'factura' })];

    const { fechaDeInicio, lineas } = await listar(filas);

    expect(fechaDeInicio).toBe('2026-01-01');
    expect(lineas.map((linea) => linea.aplicableAActivoDesde)).toEqual(['2026-01-01', null, null]);
  });
});

describe('listar lo descartado', () => {
  const pedir = async (filtros: FiltrosDeDescartadas) => {
    const pedidas: unknown[] = [];
    const casoDeUso = new ListarDescartadas({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      descartadas: {
        pagina: async (_filtros, limite) => {
          pedidas.push(limite);
          return { filas: [], total: 120 };
        },
        proveedores: async () => [{ id: 'p1', nombre: 'Agro' }],
      },
    });
    return { pedidas, respuesta: await casoDeUso.ejecutar(operador, filtros) };
  };

  it('va de 50 en 50 desde la primera página', async () => {
    const primera = await pedir({});
    const tercera = await pedir({ pagina: 3 });

    expect(primera.pedidas).toEqual([{ cantidad: DESCARTADAS_POR_PAGINA, salto: 0 }]);
    expect(tercera.pedidas).toEqual([{ cantidad: 50, salto: 100 }]);
    expect(tercera.respuesta).toEqual({
      lineas: [],
      total: 120,
      pagina: 3,
      porPagina: 50,
      proveedores: [{ id: 'p1', nombre: 'Agro' }],
    });
  });
});
