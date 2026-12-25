import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, ref, type Component } from 'vue';
import {
  desmontarCampos,
  montarCampo,
  textoEnPantalla,
  type CampoFalso,
} from '@/modulos/core/componentes/campo.soporte';
import CamposDeCiclo from '../ciclos/CamposDeCiclo.vue';
import { edicionNuevaDeCiclo } from '../../composables/ciclos/edicion-de-ciclo';
import { ajustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import AyudaDeLoYaGastado from './AyudaDeLoYaGastado.vue';
import PanelDeLoYaGastado from './PanelDeLoYaGastado.vue';
import VentanaDeSaldoInicial from './VentanaDeSaldoInicial.vue';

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

function textoDe(componente: Component, props: Record<string, unknown>): string {
  const nodos: CampoFalso[] = [];
  montarCampo({ render: () => h(componente, props) }, [], nodos);
  return textoEnPantalla(nodos);
}

const RESTE = 'reste lo que costó lo que ya salió';
const AJUSTES = ajustesDeSuperficie((_clave, predeterminado) => predeterminado);

describe('empezar a media cosecha', () => {
  it('la ventana pide restar lo que ya salió y anotar en el ciclo lo que falta, a la vista', () => {
    const texto = textoDe(VentanaDeSaldoInicial, {
      modelValue: { abierta: true, modo: 'cargar', fechaDeCorte: '2026-12-31', renglones: [], motivo: '' },
      lectura: {
        fechaDeInicio: '2027-01-01',
        corteEsperado: '2026-12-31',
        comprasAnteriores: [],
        resumenDeCompras: [],
      },
      errores: {},
      enviando: false,
      ciclo: 'Papaya 2026',
    });

    expect(texto).toContain(RESTE);
    expect(texto).toContain('cuánto falta por cosechar desde el 01/01/2027');
    expect(texto).toContain('la primera cosecha se lleva todo este costo');
  });

  it('el estado vacío también lo pide', () => {
    const cerrada = { edicion: ref({ abierta: false, motivo: '' }), errores: ref({}), enviando: ref(false) };
    const saldo = {
      lectura: ref({ saldo: null, impedimento: null, comprasAnteriores: [], resumenDeCompras: [] }),
      guardado: { ...cerrada, avisosDelGuardado: ref([]) },
      quitado: cerrada,
    };

    expect(textoDe(PanelDeLoYaGastado, { saldo, ciclo: 'Papaya 2026' })).toContain(RESTE);
  });

  it('la ayuda repite que se resta lo que ya salió', () => {
    expect(textoDe(AyudaDeLoYaGastado, {})).toContain(RESTE);
  });

  it('«Producción esperada» pide solo lo que falta si la siembra venía de antes', () => {
    const listas = { localidades: [], cultivos: [], variedades: [], destinos: [], plantaciones: [], principales: [] };
    const texto = textoDe(CamposDeCiclo, {
      modelValue: edicionNuevaDeCiclo(AJUSTES),
      errores: {},
      opciones: listas,
      nombres: { localidad: '', cultivo: '' },
      parcelas: [],
      ajustes: AJUSTES,
      mostrar: () => '',
      modoDestino: 'oculto',
      conCampana: false,
    });

    expect(texto).toContain('anote solo lo que falta por cosechar');
  });
});
