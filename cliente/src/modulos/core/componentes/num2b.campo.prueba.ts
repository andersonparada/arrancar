import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, reactive, ref } from 'vue';
import ConteoDeCaja from '@/modulos/caja-chica/componentes/ConteoDeEfectivo.vue';
import { edicionDeArqueo, resultadoDelConteo } from '@/modulos/caja-chica/composables/arqueos/edicion-de-arqueo';
import ChequesDelConteo from '@/modulos/cuentas-por-cobrar/componentes/ChequesDelConteo.vue';
import ConteoDeTurno from '@/modulos/cuentas-por-cobrar/componentes/ConteoDeEfectivo.vue';
import {
  conteoMalEscrito,
  edicionDeArqueo as edicionDelTurno,
  faltantesDelArqueo as faltantesDelTurno,
} from '@/modulos/cuentas-por-cobrar/composables/edicion-de-arqueo';
import CamposDeLiquidacion from '@/modulos/cuentas-por-liquidar/componentes/CamposDeLiquidacion.vue';
import {
  alEscribirDevuelto,
  cuadreDeLaLiquidacion,
  edicionDeLiquidacionInicial,
} from '@/modulos/cuentas-por-liquidar/composables/liquidacion/edicion-de-liquidacion';
import FilaDeLineaDeVenta from '@/modulos/libro-de-ventas/componentes/registro/FilaDeLinea.vue';
import {
  erroresLocalesDeLinea,
  lineaVacia,
} from '@/modulos/libro-de-ventas/composables/documentos/lineas-del-documento';
import RenglonDePersona from '@/modulos/planilla/componentes/dia/RenglonDePersona.vue';
import { errorDeMonto } from '../utilidades/cifra-escrita';
import { avisar, montarCampo, teclearPocoAPoco, textoEnPantalla, type CampoFalso } from './campo.soporte';

const textoDelError = (escrito: string): string | null => errorDeMonto(escrito);

beforeAll(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('document', {
    activeElement: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined });
});
afterAll(() => vi.unstubAllGlobals());

async function salir(campo: CampoFalso): Promise<void> {
  avisar(campo, 'blur');
  await nextTick();
}

describe('libro de ventas: «Más de la línea» no se cierra mientras se teclea (NUM-2b)', () => {
  it.each(['12.75', '1.234'])('«%s» llega entero al formulario y la sección sigue abierta', async (escrito) => {
    const linea = ref(lineaVacia());
    const nodos: CampoFalso[] = [];
    const campos = montarCampo(
      {
        render: () =>
          h(FilaDeLineaDeVenta, {
            numero: 1,
            conceptos: [],
            puedeQuitar: false,
            errores: erroresLocalesDeLinea(linea.value, false),
            modelValue: linea.value,
            'onUpdate:modelValue': (nueva: typeof linea.value) => (linea.value = nueva),
          }),
      },
      [],
      nodos,
    );
    const otros = campos.at(-1)!;
    const seccion = nodos.find((nodo) => nodo.etiqueta === 'details')!;
    const abierta: boolean[] = [];
    for (let hasta = 1; hasta <= escrito.length; hasta += 1) {
      await teclearPocoAPoco(otros, escrito.slice(0, hasta));
      abierta.push(!!seccion.abierto);
    }

    expect(linea.value.otrosImpuestos).toBe(escrito);
    // Una vez abierta por un error, no vuelve a cerrarse.
    expect(abierta.slice(abierta.indexOf(true)).every(Boolean)).toBe(true);
  });
});

describe('conteo del arqueo: lo mal escrito se dice bajo su billete y no vale cero', () => {
  it.each([
    ['-5', 'sin el signo menos'],
    ['1.5', 'número entero'],
  ])('«%s» billetes', async (escrito, mensaje) => {
    const edicion = reactive(edicionDeArqueo());
    const nodos: CampoFalso[] = [];
    const [campo] = montarCampo(
      {
        render: () =>
          h(ConteoDeCaja, {
            denominaciones: ['200.00'],
            modelValue: edicion.cantidades,
            'onUpdate:modelValue': () => undefined,
          }),
      },
      [],
      nodos,
    );
    await teclearPocoAPoco(campo!, escrito);
    await salir(campo!);

    expect(textoEnPantalla(nodos)).toContain(mensaje);
    expect(textoEnPantalla(nodos)).not.toContain('Suman');
    const propuesta = { denominaciones: ['200.00'], efectivoEsperado: '0.00' };
    expect(resultadoDelConteo(edicion, propuesta).tipo).toBe('revisar');
  });
});

describe('conteo del turno: cada campo dice lo suyo y nada mal escrito se suma', () => {
  it.each([
    ['-5', 'sin el signo menos'],
    ['1.5', 'número entero'],
  ])('«%s» billetes', async (escrito, mensaje) => {
    const edicion = reactive(edicionDelTurno());
    const nodos: CampoFalso[] = [];
    const [campo] = montarCampo(
      {
        render: () => h(ConteoDeTurno, { modelValue: edicion.cantidades, 'onUpdate:modelValue': () => undefined }),
      },
      [],
      nodos,
    );
    await teclearPocoAPoco(campo!, escrito);
    await salir(campo!);

    expect(textoEnPantalla(nodos)).toContain(mensaje);
    expect(conteoMalEscrito(edicion)).toBe(true);
  });

  it.each([
    ['-5', 'sin el signo menos'],
    ['1.234', 'como máximo 2 decimales'],
  ])('«%s» en el monto de un cheque', async (escrito, mensaje) => {
    const edicion = reactive(edicionDelTurno());
    edicion.cheques.push({ numero: '1', banco: 'B', monto: '' });
    const nodos: CampoFalso[] = [];
    const campos = montarCampo(
      { render: () => h(ChequesDelConteo, { modelValue: edicion.cheques, 'onUpdate:modelValue': () => undefined }) },
      [],
      nodos,
    );
    const monto = campos[2]!;
    await teclearPocoAPoco(monto, escrito);
    await salir(monto);

    expect(textoEnPantalla(nodos)).toContain(mensaje);
    expect(faltantesDelTurno(edicion).cheques).toBe(`Cheque 1, monto: ${textoDelError(escrito)}`);
    expect(conteoMalEscrito(edicion)).toBe(true);
  });
});

describe('liquidar: el otro monto no sale de una cifra a medias', () => {
  it.each(['1.234', '1,50'])('«%s» en lo devuelto deja vacío lo no liquidado', async (escrito) => {
    const anticipo = { porJustificar: '1234.50', esEmpleado: true };
    const edicion = reactive(edicionDeLiquidacionInicial(anticipo, '2026-12-24'));
    const nodos: CampoFalso[] = [];
    const campos = montarCampo(
      {
        render: () =>
          h(CamposDeLiquidacion, {
            medios: null,
            esEmpleado: true,
            errores: {},
            cuadre: cuadreDeLaLiquidacion(edicion, anticipo),
            modelValue: edicion,
            onDevuelto: (valor: string) => alEscribirDevuelto(edicion, anticipo, valor),
          }),
      },
      [],
      nodos,
    );
    const devuelto = campos[1]!;
    await teclearPocoAPoco(devuelto, escrito);
    await salir(devuelto);

    expect([edicion.devuelto, edicion.noLiquidado]).toEqual([escrito, '']);
    expect(textoEnPantalla(nodos)).toContain('Revise las cifras marcadas');
  });
});

describe('el día de la cuadrilla: la casilla roja dice por qué', () => {
  it.each([
    ['-5', 'sin el signo menos'],
    ['1.234', 'como máximo 2 decimales'],
    ['0', 'mayor que cero'],
  ])('horas «%s»', async (escrito, mensaje) => {
    const renglon = reactive({ horas: '', cantidad: '', parte: null });
    const nodos: CampoFalso[] = [];
    const [campo] = montarCampo(
      {
        render: () =>
          h(RenglonDePersona, {
            nombre: 'Ana',
            otras: '',
            modo: 'por_persona',
            forma: { forma: 'hora', unidad: null },
            renglon: { ...renglon },
            onEscribir: (_: string, valor: string) => (renglon.horas = valor),
          } as never),
      },
      [],
      nodos,
    );
    await teclearPocoAPoco(campo!, escrito);
    await salir(campo!);

    expect(textoEnPantalla(nodos)).toContain(mensaje);
    // El aviso toma su propio renglón: así no estrecha la casilla.
    const aviso = nodos.find((nodo) => nodo.texto?.includes(mensaje))!;
    expect(aviso.etiqueta).toBe('span');
  });
});
