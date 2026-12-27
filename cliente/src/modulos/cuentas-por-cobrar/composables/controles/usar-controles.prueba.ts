import { createPinia, setActivePinia } from 'pinia';
import { effectScope } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiControles, type Controles } from '../../servicios/controles.api';
import { usarControles } from './usar-controles';

const GUARDADOS: Controles = {
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 10,
  topeDeGasto: '100.00',
  topeDeCobroDirecto: '50.00',
  minutosDeBloqueo: 15,
  sinExistencia: 'bloquear',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'avisar',
  arqueoCiego: 'nunca',
  toleranciaDeCierre: '1.00',
  montoDeDevolucionSinAutorizacion: '0.00',
  diasParaAceptarDevoluciones: null,
};

const pideOtraPersona = () =>
  new ErrorApi(422, { codigo: 'autorizacion_requerida', mensaje: 'Pida a otra persona que autorice.' });

function armar() {
  const composable = effectScope().run(() => usarControles())!;
  composable.motivo.value = 'Lo acordó el dueño';
  composable.autorizacion.usuario = 'otra';
  composable.autorizacion.contrasena = 'secreta';
  return composable;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
});

describe('usarControles', () => {
  it('muestra los campos cuando el servidor pide a otra persona y no conserva la contraseña', async () => {
    const guardar = vi.spyOn(apiControles, 'guardar').mockRejectedValue(pideOtraPersona());
    const controles = armar();

    await controles.guardar();

    expect(controles.autorizacion.pedida).toBe(true);
    expect(controles.autorizacion.contrasena).toBe('');
    expect(controles.motivo.value).toBe('Lo acordó el dueño');
    // La primera vez no se había pedido: la credencial no viaja.
    expect(guardar.mock.calls[0]![0].segundaPersona).toBeUndefined();
  });

  it('pedida, manda a la otra persona, limpia la pantalla y avisa del autoaprobado', async () => {
    const guardar = vi.spyOn(apiControles, 'guardar').mockResolvedValue({ ...GUARDADOS, autoaprobado: true });
    const controles = armar();
    controles.autorizacion.pedida = true;

    await controles.guardar();

    expect(guardar.mock.calls[0]![0].segundaPersona).toEqual({ usuario: 'otra', contrasena: 'secreta' });
    expect(controles.autorizacion).toEqual({ usuario: '', contrasena: '', pedida: false });
    expect(controles.motivo.value).toBe('');
    expect(usarAvisos().avisos.at(-1)?.mensaje).toContain('autoaprobado');
  });
});
