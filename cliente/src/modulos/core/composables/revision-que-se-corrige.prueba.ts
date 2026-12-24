import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { erroresDelCobro } from '@/modulos/cuentas-por-cobrar/composables/cobros/errores-del-cobro';
import { edicionInicialDeCobro } from '@/modulos/cuentas-por-cobrar/composables/cobros/edicion-de-cobro';
import { usarFaltaQueSeCorrige, usarRevisionQueSeCorrige } from './usar-revision-que-se-corrige';

describe('el mensaje desaparece al corregir', () => {
  it('quita la frase general en cuanto deja de faltar, sin volver a guardar', async () => {
    const errores = ref<Record<string, string>>({});
    const area = ref('1,50');
    const falta = () => (area.value.includes(',') ? 'El área tratada no se puede convertir.' : null);
    const revisar = usarFaltaQueSeCorrige(errores, falta);

    expect(revisar()).toBe(false);
    area.value = '2';
    await nextTick();

    expect(errores.value).toEqual({});
  });

  it('en el cobro, al escribir 100 se va lo que decía del monto', async () => {
    const errores = ref<Record<string, string>>({});
    const edicion = ref({ ...edicionInicialDeCobro('cliente'), monto: '100', aplicado: { c1: '1.234' } });
    const revisar = usarRevisionQueSeCorrige(errores, () => erroresDelCobro(edicion.value, []));
    revisar();
    expect(errores.value['cargo-c1']).toContain('mayor que cero');

    edicion.value.aplicado = { c1: '100' };
    await nextTick();

    expect(errores.value['cargo-c1']).toBeUndefined();
  });

  it('lo que dijo el servidor no se toca', async () => {
    const errores = ref<Record<string, string>>({});
    const escrito = ref('');
    usarFaltaQueSeCorrige(errores, () => (escrito.value ? null : 'Falta.'))();
    errores.value = { general: 'El período está cerrado.' };
    escrito.value = 'algo';
    await nextTick();

    expect(errores.value.general).toBe('El período está cerrado.');
  });
});
