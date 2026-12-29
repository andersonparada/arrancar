import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import type { PropuestaDeCompensacion } from '../../servicios/tipos-de-compensaciones';
import { edicionInicial, igualar, resumenParaConfirmar, type EdicionDeCompensacion } from './edicion-de-compensacion';
import { notaDeRespaldo } from './nota-de-respaldo';
import { CONFIRMACIONES, usarConfirmacionesVigentes } from './usar-confirmaciones-vigentes';

beforeEach(() => setActivePinia(createPinia()));

const TODAS = [...CONFIRMACIONES];

async function confirmada() {
  const edicion = ref<EdicionDeCompensacion>({
    ...edicionInicial(null),
    porCobrar: { v1: '100.00' },
    porPagar: { f1: '100.00' },
  });
  const errores = ref<Record<string, string>>({});
  const preguntas = usarConfirmacionesVigentes(edicion, errores);
  errores.value = Object.fromEntries(TODAS.map((campo) => [campo, `Pregunta de ${campo}`]));
  await nextTick();
  for (const campo of TODAS) edicion.value[campo] = true;
  const marcadas = () => TODAS.filter((campo) => edicion.value[campo]);
  return { edicion, errores, preguntas, marcadas };
}

describe('las confirmaciones de una compensación', () => {
  it('agregar un documento retira la de su lado y la del umbral, con su pregunta', async () => {
    const { edicion, errores, preguntas, marcadas } = await confirmada();
    edicion.value.porCobrar = { ...edicion.value.porCobrar, v2: '50.00' };
    await nextTick();
    expect(marcadas()).toEqual(['confirmoSinRetencionPorPagar']);
    expect(Object.keys(preguntas.value)).toEqual(['confirmoSinRetencionPorPagar']);
    expect(Object.keys(errores.value)).toEqual(['confirmoSinRetencionPorPagar']);
  });

  it('cambiar la fecha o el respaldo retira solo la del umbral', async () => {
    for (const cambio of [{ fecha: '2027-01-05' }, { tipoDeRespaldo: 'escritura_publica' as const }]) {
      const { edicion, marcadas } = await confirmada();
      Object.assign(edicion.value, cambio);
      await nextTick();
      expect(marcadas()).toEqual(['confirmoSinRetencionPorCobrar', 'confirmoSinRetencionPorPagar']);
    }
  });

  it('«Igualar al menor» retira la del lado que bajó', async () => {
    const { edicion, marcadas } = await confirmada();
    edicion.value.porPagar = { f1: '60.00' };
    await nextTick();
    for (const campo of TODAS) edicion.value[campo] = true;
    const propuesta = { porCobrar: [{ cargoId: 'v1', disponible: '100.00', saldo: '100.00' }], porPagar: [] };
    const conFactura = { ...propuesta, porPagar: [{ cargoId: 'f1', saldo: '60.00', autorizado: true }] };
    edicion.value = igualar(conFactura as unknown as PropuestaDeCompensacion, edicion.value);
    await nextTick();
    expect(marcadas()).toEqual(['confirmoSinRetencionPorPagar']);
  });

  it('la casilla marcada conserva su pregunta aunque otro intento falle por otra causa', async () => {
    const { errores, preguntas, marcadas } = await confirmada();
    errores.value = { referenciaDelAcuerdo: 'Escriba el número.' };
    await nextTick();
    expect(marcadas()).toEqual(TODAS);
    expect(preguntas.value.confirmoSinRetencionPorCobrar).toBe('Pregunta de confirmoSinRetencionPorCobrar');
  });
});

describe('la nota de respaldo', () => {
  const resumen = { meDeben: 100, lesDebo: 100, compensado: 100, quedaPorCobrar: 0, quedaPorPagar: 0 };

  it('sale en la confirmación salvo con escritura pública', () => {
    expect(resumenParaConfirmar('Don Luis', resumen, 'liquidacion_firmada')).toContain('no es pagar por banco');
    expect(resumenParaConfirmar('Don Luis', resumen, 'contrato_de_cuenta_corriente')).toContain('escritura pública');
    expect(resumenParaConfirmar('Don Luis', resumen, 'escritura_publica')).not.toContain('SAT');
    expect(notaDeRespaldo('escritura_publica')).toBeNull();
  });
});
