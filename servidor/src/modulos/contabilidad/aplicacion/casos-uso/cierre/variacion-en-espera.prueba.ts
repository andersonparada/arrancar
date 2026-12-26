import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CatalogoDeReglas } from '../../../dominio/hechos/catalogo-de-reglas.js';
import { HechoIncompleto } from '../../../dominio/hechos/errores-de-hechos.js';
import type { EventoParaRegla, ReglaDeHecho } from '../../../dominio/hechos/plan-de-hecho.js';
import { hallazgoDeLaVariacionEnEspera } from './hallazgos-de-cultivos.js';
import { VariacionEnEspera, type DependenciasDeVariacionEnEspera } from './variacion-en-espera.js';

const operador = { cuentaId: 'c', empresaId: 'e' } as Operador;

interface Datos {
  fecha: string;
  debe: number;
  haber: number;
  falla?: boolean;
}

/** Una partida en espera con una línea de variación y otra de inventario por los montos del evento. */
const regla: ReglaDeHecho = {
  nombres: ['inventarios.costo_ajustado'],
  planear(evento) {
    const { fecha, debe, haber, falla } = evento.datos as Datos;
    if (falla) throw new HechoIncompleto(evento.nombre, 'renglones');
    const lineas = [
      { rol: 'variacion_de_produccion_agricola' as const, debe, haber },
      { rol: 'inventario' as const, debe: haber, haber: debe },
    ];
    const origen = { modulo: 'inventarios.documentos', documentoId: evento.id };
    const partidas = [{ fechaDelHecho: fecha, glosa: 'Flete', origen, lineas }];
    return { tipo: 'en_espera', codigo: 'x', detalle: 'x', partidas };
  },
};

const evento = (id: string, datos: Datos): EventoParaRegla => ({
  ...{ id, datos, numero: Number(id), version: 1, ocurridoEn: new Date() },
  nombre: 'inventarios.costo_ajustado',
});

function armar(eventos: EventoParaRegla[], activo = true) {
  const politica = async () => 'segun_destino';
  const dependencias = {
    catalogo: new CatalogoDeReglas([regla]),
    pendientes: { pendientes: async () => eventos },
    inicios: { obtener: async () => ({ fecha: '2026-01-01', armadaEn: null }) },
    calendario: { ejerciciosCerrados: async () => new Set<number>() },
    politicas: {
      ...{ comisionesConFactura: politica, ajusteDeLoSalido: politica },
      ...{ ajusteDeLoProducido: politica, tipoDePersona: politica },
    },
    cargaInicial: { obtener: async () => ({ fechaDeInicio: '2026-01-01' }) },
  } as unknown as DependenciasDeVariacionEnEspera;
  return new VariacionEnEspera(dependencias, { activo: async () => activo });
}

describe('cuánto de la variación viene de hechos en espera', () => {
  it('un cargo definitivo de un ciclo ya cerrado sale como faltante al Debe, no como saldo que sobra', async () => {
    const calculo = armar([evento('1', { fecha: '2026-11-10', debe: 120000, haber: 0 })]);

    const [aviso] = hallazgoDeLaVariacionEnEspera(await calculo.centavosHasta(operador, '2026-12-31'));

    expect(aviso!.mensaje).toContain('le faltan Q 1,200.00 al Debe');
    expect(aviso!.mensaje).not.toContain('saldo acreedor');
  });

  it('suma lo que falta por asentar y lo devuelve con el signo contrario', async () => {
    const calculo = armar([evento('1', { fecha: '2026-11-10', debe: 1200, haber: 0 })]);

    expect(await calculo.centavosHasta(operador, '2026-12-31')).toBe(-1200);
  });

  it('lo que se compensa no deja saldo, y no cuenta lo posterior al corte ni lo que no se puede planear', async () => {
    const calculo = armar([
      evento('1', { fecha: '2026-11-10', debe: 1200, haber: 0 }),
      evento('2', { fecha: '2026-11-11', debe: 0, haber: 1200 }),
      evento('3', { fecha: '2027-01-02', debe: 900, haber: 0 }),
      evento('4', { fecha: '2026-11-12', debe: 900, haber: 0, falla: true }),
    ]);

    expect(await calculo.centavosHasta(operador, '2026-12-31')).toBe(0);
  });

  it('apagado por la empresa, no calcula nada', async () => {
    const calculo = armar([evento('1', { fecha: '2026-11-10', debe: 1200, haber: 0 })], false);

    expect(await calculo.centavosHasta(operador, '2026-12-31')).toBe(0);
  });
});
