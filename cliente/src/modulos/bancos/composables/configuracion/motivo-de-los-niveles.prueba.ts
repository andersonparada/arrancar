import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCambiosDeConfiguracion } from '@/modulos/core/composables/configuracion/usar-cambios-de-configuracion';
import { apiConfiguracion, type VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';

const niveles: VariableConfiguracion = {
  clave: 'bancos.aprobaciones.niveles',
  descripcion: 'Niveles',
  niveles: ['empresa'],
  predeterminado: [{ desde: '0.00', aprobadores: 1 }],
  control: { tipo: 'otro' },
  valores: {},
  efectivo: [{ desde: '0.00', aprobadores: 1 }],
  origen: 'predeterminado',
  auditada: true,
};

const valor = [{ desde: '5000.00', aprobadores: 2 }];
const borradores = ref<Record<string, unknown>>({
  [`${niveles.clave}:empresa`]: valor,
  [`${niveles.clave}:motivo`]: ' Ya hay dos firmas ',
});

describe('motivo al cambiar los niveles de aprobación', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(usarSesion(), 'cargar').mockResolvedValue();
  });

  it('lo envía al guardar con el editor propio', async () => {
    const establecer = vi.spyOn(apiConfiguracion, 'establecer').mockResolvedValue();
    await usarCambiosDeConfiguracion(borradores, async () => {}).guardar(niveles, 'empresa');
    expect(establecer).toHaveBeenCalledWith(niveles.clave, 'empresa', { valor, motivo: 'Ya hay dos firmas' });
  });

  it('lo envía también al volver a heredar', async () => {
    const restablecer = vi.spyOn(apiConfiguracion, 'restablecer').mockResolvedValue(undefined as never);
    await usarCambiosDeConfiguracion(borradores, async () => {}).restablecer(niveles, 'empresa');
    expect(restablecer).toHaveBeenCalledWith(niveles.clave, 'empresa', 'Ya hay dos firmas');
  });
});
