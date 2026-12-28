import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, reactive, type Component } from 'vue';
import CamposDeLote from '@/modulos/ganaderia/componentes/lotes/CamposDeLote.vue';
import VentanaDePesaje from '@/modulos/ganaderia/componentes/pesos/VentanaDePesaje.vue';
import { edicionDeLoteNuevo } from '@/modulos/ganaderia/composables/lotes/edicion-de-lote';
import { pesajeNuevo } from '@/modulos/ganaderia/composables/pesos/edicion-de-pesaje';
import FilaDeRenglon from '@/modulos/inventarios/componentes/documentos/FilaDeRenglon.vue';
import FilaDeRenglonRecibido from '@/modulos/inventarios/componentes/recepciones/FilaDeRenglonRecibido.vue';
import { renglonNuevo } from '@/modulos/inventarios/composables/documentos/edicion-de-renglones';
import RepetirATodos from '@/modulos/planilla/componentes/dia/RepetirATodos.vue';
import CamposDeJornada from '@/modulos/planilla/componentes/jornadas/CamposDeJornada.vue';
import TarjetaDeAsistencia from '@/modulos/planilla/componentes/novedades/TarjetaDeAsistencia.vue';
import TablaDeLaGrilla from '@/modulos/planilla/componentes/novedades/TablaDeLaGrilla.vue';
import { jornadaNueva } from '@/modulos/planilla/composables/jornadas/edicion-de-jornada';
import { primerNumeroMalEscrito } from '../utilidades/numeros-mal-escritos';
import {
  avisar,
  desmontarCampos,
  montarCampo,
  teclearPocoAPoco,
  textoEnPantalla,
  type CampoFalso,
} from './campo.soporte';

beforeAll(() => {
  setActivePinia(createPinia());
  const nada = () => undefined;
  vi.stubGlobal('document', {
    activeElement: null,
    body: { style: {} },
    addEventListener: nada,
    removeEventListener: nada,
  });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterEach(desmontarCampos);
afterAll(() => vi.unstubAllGlobals());

function montar(componente: Component, props: Record<string, unknown>) {
  const nodos: CampoFalso[] = [];
  const campos = montarCampo({ render: () => h(componente, props) }, [], nodos);
  return { campos, texto: () => textoEnPantalla(nodos) };
}

async function escribirYSalir(campo: CampoFalso, escrito: string): Promise<void> {
  await teclearPocoAPoco(campo, escrito);
  avisar(campo, 'blur');
  await nextTick();
}

const comun = { indice: 0, errores: {}, opcionesDeArticulos: [], opcionesDeUnidades: [], opcionesDeLotes: [] };

describe('los campos marcan el error al salir e impiden enviar', () => {
  const lote = () => ({
    errores: {},
    fincas: [],
    instalaciones: [],
    habilitadas: [],
    unidad: 'kg',
    modelValue: edicionDeLoteNuevo(),
  });
  const jornada = () => ({
    errores: {},
    cuadrillas: [],
    opciones: { localidades: [], jornadasEnOtraLocalidad: false },
    tope: 200,
    hoy: '2026-12-24',
    corrigiendo: false,
    modelValue: jornadaNueva('2026-12-24'),
  });
  const pesaje = () => ({ errores: {}, enviando: false, unidad: 'kg', modelValue: pesajeNuevo('2026-12-24') });
  const recibido = () => ({
    ...comun,
    manejaLotes: false,
    vencimientoObligatorio: false,
    modelValue: { ...renglonNuevo(), titulo: 'Cemento', proveedor: 'P', pendiente: '1', monto: '' },
  });
  const manual = () => ({ ...comun, manejaLotes: false, conCosto: true, modelValue: renglonNuevo() });
  const asistencia = () => ({
    modelValue: {
      nombre: 'Ana',
      cobraPorDia: true,
      yaRegistrado: null,
      marca: null,
      extras: { horas: '', unidades: '' },
      extrasRegistrados: { horas: '', unidades: '' },
    },
  });
  const grilla = () => ({
    personas: [{ id: 'a', nombre: 'Ana' }],
    dias: [],
    celdas: {},
    yaRegistradas: {},
    extrasRegistrados: {},
    deCuadrilla: {},
    extras: {},
  });

  // `posicion` es la de la casilla que se prueba entre las que dibuja el componente.
  it.each([
    {
      caso: 'cantidad recibida',
      componente: FilaDeRenglonRecibido,
      props: recibido,
      posicion: 0,
      escrito: '1.23456',
      mensaje: 'como máximo 4 decimales',
    },
    {
      caso: 'costo recibido',
      componente: FilaDeRenglonRecibido,
      props: recibido,
      posicion: 1,
      escrito: '1.234',
      mensaje: 'como máximo 2 decimales',
    },
    {
      caso: 'cantidad de entrada manual',
      componente: FilaDeRenglon,
      props: manual,
      posicion: 0,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'costo de entrada manual',
      componente: FilaDeRenglon,
      props: manual,
      posicion: 1,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'peso del animal',
      componente: VentanaDePesaje,
      props: pesaje,
      posicion: 0,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'condición corporal 7',
      componente: VentanaDePesaje,
      props: pesaje,
      posicion: -1,
      escrito: '7',
      mensaje: 'de 1 a 5',
    },
    {
      caso: 'condición corporal 3.25',
      componente: VentanaDePesaje,
      props: pesaje,
      posicion: -1,
      escrito: '3.25',
      mensaje: 'como máximo 1 decimal',
    },
    {
      caso: 'peso meta',
      componente: CamposDeLote,
      props: lote,
      posicion: 3,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'ganancia meta',
      componente: CamposDeLote,
      props: lote,
      posicion: 4,
      escrito: '-1',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'jornales de cuadrilla',
      componente: CamposDeJornada,
      props: jornada,
      posicion: 2,
      escrito: '1.234',
      mensaje: 'como máximo 2 decimales',
    },
    {
      caso: 'horas extra en tarjeta',
      componente: TarjetaDeAsistencia,
      props: asistencia,
      posicion: 0,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'unidades en tarjeta',
      componente: TarjetaDeAsistencia,
      props: asistencia,
      posicion: 1,
      escrito: '1.234',
      mensaje: 'como máximo 2 decimales',
    },
    {
      caso: 'horas extra en grilla',
      componente: TablaDeLaGrilla,
      props: grilla,
      posicion: 0,
      escrito: '-5',
      mensaje: 'sin el signo menos',
    },
    {
      caso: 'unidades en grilla',
      componente: TablaDeLaGrilla,
      props: grilla,
      posicion: 1,
      escrito: '1,50',
      mensaje: 'Use el punto',
    },
  ])('$caso', async ({ componente, props, posicion, escrito, mensaje }) => {
    const { campos, texto } = montar(componente, reactive(props()));
    await escribirYSalir(campos.at(posicion)!, escrito);

    expect(texto()).toContain(mensaje);
    expect(primerNumeroMalEscrito()).toContain(mensaje);
  });

  it('«Misma cantidad a todos» lo explica', async () => {
    const { campos, texto } = montar(RepetirATodos, {
      tarjeta: { renglones: [] },
      dia: {},
      forma: { forma: 'destajo', unidad: 'caja' },
    });
    await escribirYSalir(campos[0]!, '1.234');

    expect(texto()).toContain('como máximo 2 decimales');
  });
});
